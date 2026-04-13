import os
import logging
from pathlib import Path
from typing import List, Dict, Any
from dotenv import load_dotenv
from backend.core.xener_engine import get_xener_engine

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
USER_DATA_PATH = os.getenv('USER_DATA_PATH', 'user_data')
USER_DATA_DIR = BASE_DIR / USER_DATA_PATH

logger = logging.getLogger(__name__)


class ConfigService:
    def __init__(self):
        self._xener_engine = None

    def _get_xener_engine(self):
        if self._xener_engine is None:
            self._xener_engine = get_xener_engine()
        return self._xener_engine

    def get_config_options(self) -> Dict[str, Any]:
        try:
            xener_engine = self._get_xener_engine()
            
            if not xener_engine.is_initialized():
                return {
                    "success": False,
                    "error": "Xener引擎未初始化",
                    "data": None
                }

            organs = list(xener_engine.get_available_organs())
            species = xener_engine.get_available_species()

            return {
                "success": True,
                "data": {
                    "organs": sorted(organs),
                    "species": sorted(species)
                }
            }
        except Exception as e:
            logger.error(f"获取配置选项失败: {e}")
            return {
                "success": False,
                "error": "获取配置选项失败",
                "data": None
            }

    def validate_label(self, label: str) -> Dict[str, Any]:
        try:
            if not label or not label.strip():
                return {
                    "success": False,
                    "valid": False,
                    "message": "标签不能为空"
                }

            label = label.strip()

            if not label.replace("_", "").replace("-", "").isalnum():
                return {
                    "success": False,
                    "valid": False,
                    "message": "标签只能包含字母、数字、下划线和连字符"
                }

            if len(label) > 255:
                return {
                    "success": False,
                    "valid": False,
                    "message": "标签长度不能超过255个字符"
                }

            workspace_path = USER_DATA_DIR / label
            
            if not workspace_path.is_relative_to(USER_DATA_DIR):
                return {
                    "success": False,
                    "valid": False,
                    "message": "标签包含无效字符"
                }
            
            if workspace_path.exists():
                return {
                    "success": True,
                    "valid": False,
                    "message": "标签已存在"
                }

            return {
                "success": True,
                "valid": True,
                "message": "标签可用"
            }
        except Exception as e:
            logger.error(f"验证标签失败: {e}")
            return {
                "success": False,
                "valid": False,
                "message": "验证失败"
            }


config_service = ConfigService()
