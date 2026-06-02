import uuid
import hashlib
import logging
import aiofiles
from pathlib import Path
from typing import Optional, List
from backend.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {
    'h5ad': ['h5ad'],
    'fasta': ['fa', 'fasta']
}

MAX_FILE_SIZE = 1024 * 1024 * 1024

TEMP_DIR = settings.get_temp_upload_path()

CHUNK_SIZE = 5 * 1024 * 1024
CHUNK_THRESHOLD = 100 * 1024 * 1024


def validate_file_extension(filename: str, file_type: str) -> bool:
    ext = filename.split('.')[-1].lower()
    allowed = ALLOWED_EXTENSIONS.get(file_type, [])
    return ext in allowed


def validate_file_size(size: int) -> bool:
    return size <= MAX_FILE_SIZE


def get_file_extension(filename: str) -> str:
    return filename.split('.')[-1].lower()


async def save_upload_file(
    upload_file,
    destination: Path,
    max_size: int = MAX_FILE_SIZE
) -> dict:
    file_size = 0

    destination.parent.mkdir(parents=True, exist_ok=True)

    with destination.open('wb') as f:
        while True:
            chunk = await upload_file.read(8192)
            if not chunk:
                break

            file_size += len(chunk)
            if file_size > max_size:
                if f:
                    try:
                        f.close()
                    except Exception:
                        pass
                if destination.exists():
                    try:
                        destination.unlink()
                    except Exception:
                        pass
                raise ValueError(f"[文件过大] 上传文件超过{max_size // (1024 * 1024)}MB限制")

            f.write(chunk)

    return {
        'filename': upload_file.filename,
        'path': str(destination),
        'size': file_size
    }


def generate_temp_filename(original_filename: str, file_type: str) -> str:
    allowed_exts = ALLOWED_EXTENSIONS.get(file_type, [])
    ext = original_filename.split('.')[-1].lower() if '.' in original_filename else ''
    if ext not in allowed_exts:
        ext = allowed_exts[0] if allowed_exts else 'bin'
    unique_id = str(uuid.uuid4())[:8]
    return f"{unique_id}.{ext}"


class FileHandler:
    def __init__(self, temp_dir: str = None):
        self.temp_dir = Path(temp_dir) if temp_dir else TEMP_DIR
        self.temp_dir.mkdir(parents=True, exist_ok=True)

    def validate_upload(self, filename: str, file_type: str, size: int) -> tuple[bool, Optional[str]]:
        if not validate_file_extension(filename, file_type):
            if file_type == 'h5ad':
                return False, "[格式错误] h5ad文件格式不正确"
            elif file_type == 'fasta':
                return False, "[格式错误] fasta文件格式不正确"

        if not validate_file_size(size):
            max_mb = MAX_FILE_SIZE // (1024 * 1024)
            return False, f"[文件过大] 上传文件超过{max_mb}MB限制"

        return True, None

    async def save_temp_file(self, upload_file, file_type: str) -> dict:
        temp_filename = generate_temp_filename(upload_file.filename, file_type)
        temp_path = self.temp_dir / temp_filename

        result = await save_upload_file(upload_file, temp_path)

        return {
            'temp_path': result['path'],
            'original_filename': upload_file.filename,
            'size': result['size'],
            'file_type': file_type
        }

    def cleanup_temp_file(self, temp_path: str) -> bool:
        try:
            path = Path(temp_path).resolve()
            temp_dir = self.temp_dir.resolve()
            if not str(path).startswith(str(temp_dir)):
                logger.warning(f"Attempted path traversal attack: {temp_path}")
                return False
            if path.exists() and path.is_file():
                path.unlink()
                return True
        except Exception as e:
            logger.error(f"Failed to cleanup temp file {temp_path}: {e}")
        return False

    def get_chunk_dir(self, upload_id: str) -> Path:
        chunk_dir = self.temp_dir / upload_id
        chunk_dir.mkdir(parents=True, exist_ok=True)
        return chunk_dir

    async def save_chunk(self, upload_id: str, chunk_index: int, chunk: bytes) -> dict:
        chunk_dir = self.get_chunk_dir(upload_id)
        chunk_path = chunk_dir / f"{chunk_index}.part"

        async with aiofiles.open(chunk_path, 'wb') as f:
            await f.write(chunk)

        return {
            'upload_id': upload_id,
            'chunk_index': chunk_index,
            'chunk_path': str(chunk_path),
            'size': len(chunk)
        }

    def get_upload_status(self, upload_id: str, total_chunks: int) -> dict:
        chunk_dir = self.temp_dir / upload_id
        if not chunk_dir.exists():
            return {
                'upload_id': upload_id,
                'uploaded_chunks': [],
                'total_chunks': total_chunks,
                'is_complete': False
            }

        uploaded_chunks = []
        for i in range(total_chunks):
            chunk_path = chunk_dir / f"{i}.part"
            if chunk_path.exists():
                uploaded_chunks.append(i)

        return {
            'upload_id': upload_id,
            'uploaded_chunks': uploaded_chunks,
            'total_chunks': total_chunks,
            'is_complete': len(uploaded_chunks) == total_chunks
        }

    def merge_chunks(self, upload_id: str, filename: str, total_chunks: int, expected_md5: str = None) -> dict:
        chunk_dir = self.temp_dir / upload_id
        if not chunk_dir.exists():
            raise ValueError(f"上传会话 {upload_id} 不存在")

        ext = filename.split('.')[-1].lower() if '.' in filename else 'bin'
        output_filename = f"{upload_id}.{ext}"
        output_path = self.temp_dir / output_filename

        try:
            with open(output_path, 'wb') as outfile:
                md5_hash = hashlib.md5()
                for i in range(total_chunks):
                    chunk_path = chunk_dir / f"{i}.part"
                    if not chunk_path.exists():
                        raise ValueError(f"分片 {i} 缺失")

                    with open(chunk_path, 'rb') as infile:
                        chunk_data = infile.read()
                        outfile.write(chunk_data)
                        md5_hash.update(chunk_data)

            actual_md5 = md5_hash.hexdigest()

            if expected_md5 and actual_md5 != expected_md5:
                output_path.unlink()
                raise ValueError(f"文件完整性校验失败: 期望 MD5 {expected_md5}, 实际 MD5 {actual_md5}")

            self.cleanup_chunks(upload_id)

            return {
                'filename': filename,
                'filepath': str(output_path),
                'md5': actual_md5,
                'status': 'verified' if expected_md5 else 'merged',
                'message': '文件完整性校验通过' if expected_md5 else '文件合并成功'
            }
        except Exception as e:
            if output_path.exists():
                output_path.unlink()
            raise e

    def cleanup_chunks(self, upload_id: str) -> bool:
        try:
            chunk_dir = self.temp_dir / upload_id
            if chunk_dir.exists():
                import shutil
                shutil.rmtree(chunk_dir)
            return True
        except Exception as e:
            logger.error(f"Failed to cleanup chunks for {upload_id}: {e}")
            return False

    def cleanup_old_chunks(self, max_age_hours: int = 24) -> int:
        cleaned_count = 0
        try:
            import time
            current_time = time.time()
            if not self.temp_dir.exists():
                return 0

            for item in self.temp_dir.iterdir():
                if item.is_dir():
                    try:
                        mtime = item.stat().st_mtime
                        age_hours = (current_time - mtime) / 3600
                        if age_hours > max_age_hours:
                            import shutil
                            shutil.rmtree(item)
                            cleaned_count += 1
                            logger.info(f"Cleaned up old chunk directory: {item.name}")
                    except Exception as e:
                        logger.error(f"Failed to check/clean directory {item}: {e}")
        except Exception as e:
            logger.error(f"Failed to cleanup old chunks: {e}")
        return cleaned_count
