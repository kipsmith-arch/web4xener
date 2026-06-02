import pytest
import sys
import asyncio
import tempfile
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from backend.services.file_handler import (
    validate_file_extension,
    validate_file_size,
    get_file_extension,
    FileHandler,
    MAX_FILE_SIZE,
    CHUNK_SIZE,
    CHUNK_THRESHOLD
)


class TestValidateFileExtension:
    def test_valid_h5ad_extension(self):
        assert validate_file_extension('test.h5ad', 'h5ad') is True

    def test_valid_fasta_extension(self):
        assert validate_file_extension('test.fa', 'fasta') is True
        assert validate_file_extension('test.fasta', 'fasta') is True

    def test_invalid_h5ad_extension(self):
        assert validate_file_extension('test.txt', 'h5ad') is False
        assert validate_file_extension('test.h5', 'h5ad') is False

    def test_invalid_fasta_extension(self):
        assert validate_file_extension('test.txt', 'fasta') is False
        assert validate_file_extension('test.fa.gz', 'fasta') is False


class TestValidateFileSize:
    def test_valid_file_size(self):
        assert validate_file_size(1024) is True
        assert validate_file_size(1024 * 1024) is True
        assert validate_file_size(MAX_FILE_SIZE) is True

    def test_invalid_file_size(self):
        assert validate_file_size(MAX_FILE_SIZE + 1) is False
        assert validate_file_size(2 * MAX_FILE_SIZE) is False


class TestGetFileExtension:
    def test_get_extension(self):
        assert get_file_extension('test.h5ad') == 'h5ad'
        assert get_file_extension('test.fa') == 'fa'
        assert get_file_extension('test.fasta') == 'fasta'
        assert get_file_extension('test.FASTA') == 'fasta'

    def test_no_extension(self):
        assert get_file_extension('testfile') == 'testfile'


class TestFileHandler:
    def test_validate_upload_valid_h5ad(self):
        handler = FileHandler()
        is_valid, error = handler.validate_upload('test.h5ad', 'h5ad', 1024)
        assert is_valid is True
        assert error is None

    def test_validate_upload_valid_fasta(self):
        handler = FileHandler()
        is_valid, error = handler.validate_upload('test.fa', 'fasta', 1024)
        assert is_valid is True
        assert error is None

    def test_validate_upload_invalid_h5ad_format(self):
        handler = FileHandler()
        is_valid, error = handler.validate_upload('test.txt', 'h5ad', 1024)
        assert is_valid is False
        assert error == "[格式错误] h5ad文件格式不正确"

    def test_validate_upload_invalid_fasta_format(self):
        handler = FileHandler()
        is_valid, error = handler.validate_upload('test.txt', 'fasta', 1024)
        assert is_valid is False
        assert error == "[格式错误] fasta文件格式不正确"

    def test_validate_upload_file_too_large(self):
        handler = FileHandler()
        too_large_size = MAX_FILE_SIZE + 1
        is_valid, error = handler.validate_upload('test.h5ad', 'h5ad', too_large_size)
        assert is_valid is False
        assert "[文件过大]" in error


class TestChunkUpload:
    def test_chunk_size_constant(self):
        assert CHUNK_SIZE == 5 * 1024 * 1024

    def test_chunk_threshold_constant(self):
        assert CHUNK_THRESHOLD == 100 * 1024 * 1024

    def test_get_chunk_dir(self):
        handler = FileHandler()
        chunk_dir = handler.get_chunk_dir('test-upload-id')
        assert 'test-upload-id' in str(chunk_dir)

    def test_get_upload_status_empty(self):
        handler = FileHandler()
        status = handler.get_upload_status('nonexistent-upload', 10)
        assert status['upload_id'] == 'nonexistent-upload'
        assert status['uploaded_chunks'] == []
        assert status['total_chunks'] == 10
        assert status['is_complete'] is False

    @pytest.mark.asyncio
    async def test_save_chunk(self):
        handler = FileHandler()
        upload_id = 'test-chunk-upload'
        chunk_data = b'test chunk data'

        result = await handler.save_chunk(upload_id, 0, chunk_data)

        assert result['upload_id'] == upload_id
        assert result['chunk_index'] == 0
        assert result['size'] == len(chunk_data)

    def test_merge_chunks(self):
        handler = FileHandler()
        import tempfile
        import shutil

        temp_dir = tempfile.mkdtemp()
        handler.temp_dir = Path(temp_dir)

        try:
            upload_id = 'test-merge'
            chunk_dir = handler.temp_dir / upload_id
            chunk_dir.mkdir(parents=True, exist_ok=True)

            (chunk_dir / '0.part').write_bytes(b'Hello ')
            (chunk_dir / '1.part').write_bytes(b'World')

            result = handler.merge_chunks(upload_id, 'test.txt', 2)

            assert result['filename'] == 'test.txt'
            assert result['status'] == 'merged'
            assert 'filepath' in result
            assert 'md5' in result

            output_path = Path(result['filepath'])
            assert output_path.read_bytes() == b'Hello World'
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    def test_merge_chunks_with_md5_verification(self):
        handler = FileHandler()
        import tempfile
        import shutil

        temp_dir = tempfile.mkdtemp()
        handler.temp_dir = Path(temp_dir)

        try:
            upload_id = 'test-md5'
            chunk_dir = handler.temp_dir / upload_id
            chunk_dir.mkdir(parents=True, exist_ok=True)

            import hashlib
            content = b'test content for md5'
            expected_md5 = hashlib.md5(content).hexdigest()

            (chunk_dir / '0.part').write_bytes(content)

            result = handler.merge_chunks(upload_id, 'test.txt', 1, expected_md5)

            assert result['status'] == 'verified'
            assert result['md5'] == expected_md5
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    def test_merge_chunks_md5_mismatch(self):
        handler = FileHandler()
        import tempfile
        import shutil

        temp_dir = tempfile.mkdtemp()
        handler.temp_dir = Path(temp_dir)

        try:
            upload_id = 'test-md5-fail'
            chunk_dir = handler.temp_dir / upload_id
            chunk_dir.mkdir(parents=True, exist_ok=True)

            (chunk_dir / '0.part').write_bytes(b'test content')

            with pytest.raises(ValueError) as exc_info:
                handler.merge_chunks(upload_id, 'test.txt', 1, 'wrong-md5')

            assert '文件完整性校验失败' in str(exc_info.value)
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    def test_cleanup_chunks(self):
        handler = FileHandler()
        import tempfile
        import shutil

        temp_dir = tempfile.mkdtemp()
        handler.temp_dir = Path(temp_dir)

        try:
            upload_id = 'test-cleanup'
            chunk_dir = handler.temp_dir / upload_id
            chunk_dir.mkdir(parents=True, exist_ok=True)
            (chunk_dir / '0.part').write_bytes(b'test')

            result = handler.cleanup_chunks(upload_id)
            assert result is True
            assert not chunk_dir.exists()
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
