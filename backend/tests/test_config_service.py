import pytest
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from backend.services.config_service import ConfigService


class TestConfigService:
    def setup_method(self):
        self.service = ConfigService()

    @patch('backend.services.config_service.get_xener_engine')
    def test_get_config_options_success(self, mock_get_engine):
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = True
        mock_engine.get_available_organs.return_value = {'Leaf', 'Root', 'Stem'}
        mock_engine.get_available_species.return_value = ['Oryza_sativa', 'Zea_mays']
        
        mock_get_engine.return_value = mock_engine
        
        result = self.service.get_config_options()
        
        assert result['success'] is True
        assert result['data']['organs'] == ['Leaf', 'Root', 'Stem']
        assert result['data']['species'] == ['Oryza_sativa', 'Zea_mays']

    @patch('backend.services.config_service.get_xener_engine')
    def test_get_config_options_not_initialized(self, mock_get_engine):
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = False
        
        mock_get_engine.return_value = mock_engine
        
        result = self.service.get_config_options()
        
        assert result['success'] is False
        assert '未初始化' in result['error']

    def test_validate_label_empty(self):
        result = self.service.validate_label("")
        
        assert result['success'] is False
        assert result['valid'] is False

    def test_validate_label_whitespace(self):
        result = self.service.validate_label("   ")
        
        assert result['success'] is False
        assert result['valid'] is False

    def test_validate_label_invalid_chars(self):
        result = self.service.validate_label("test@label")
        
        assert result['success'] is False
        assert result['valid'] is False

    @patch('backend.services.config_service.settings.get_user_data_dir')
    def test_validate_label_exists(self, mock_get_user_data_dir):
        mock_path = MagicMock()
        mock_path.exists.return_value = True
        mock_path.is_relative_to.return_value = True
        mock_dir = MagicMock()
        mock_dir.__truediv__.return_value = mock_path
        mock_get_user_data_dir.return_value = mock_dir

        result = self.service.validate_label("existing_label")

        assert result['success'] is True
        assert result['valid'] is False
        assert '已存在' in result['message']

    @patch('backend.services.config_service.settings.get_user_data_dir')
    def test_validate_label_available(self, mock_get_user_data_dir):
        mock_path = MagicMock()
        mock_path.exists.return_value = False
        mock_path.is_relative_to.return_value = True
        mock_dir = MagicMock()
        mock_dir.__truediv__.return_value = mock_path
        mock_get_user_data_dir.return_value = mock_dir

        result = self.service.validate_label("new_label")

        assert result['success'] is True
        assert result['valid'] is True
        assert '可用' in result['message']
