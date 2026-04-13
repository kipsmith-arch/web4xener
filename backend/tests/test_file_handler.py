import pytest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from backend.services.file_handler import (
    validate_file_extension,
    validate_file_size,
    get_file_extension,
    FileHandler,
    MAX_FILE_SIZE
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


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
