import os
import uuid
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {
    'h5ad': ['h5ad'],
    'fasta': ['fa', 'fasta']
}

MAX_FILE_SIZE = 1024 * 1024 * 1024

TEMP_DIR = Path(__file__).parent.parent / 'temp_uploads'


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
        self.temp_dir = Path(temp_dir) if temp_dir else Path(__file__).parent.parent / 'temp_uploads'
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
