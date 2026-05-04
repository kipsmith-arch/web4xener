"""
集中配置模块
所有配置必须通过此模块访问，避免重复 load_dotenv() 调用
"""
import sys
from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

# 唯一允许调用 load_dotenv() 的位置
load_dotenv()


def _resolve_path(value: str, field_name: str) -> Path:
    """将配置值解析为绝对路径，如果不是绝对路径则退出系统"""
    if not value:
        return Path.cwd() / "user_data"

    path = Path(value)
    if not path.is_absolute():
        print(f"[CONFIG ERROR] 配置项 {field_name} 必须使用绝对路径，当前值: {value}")
        print("[CONFIG ERROR] 请在 .env 文件中配置绝对路径，例如: /data/user_data 或 D:\\data\\user_data")
        sys.exit(1)
    return path


class Settings(BaseSettings):
    """集中配置类"""

    # 服务器配置
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000

    # CORS 配置
    allowed_origins: str = "http://localhost:5173"

    # 路径配置（必须为绝对路径）
    frontend_dist_dir: str = ""
    user_data_dir: str = ""
    temp_upload_path: str = ""

    # 任务队列配置
    max_file_size: int = 1073741824  # 1GB
    max_queue_len: int = 10
    max_time_limits: int = 1800  # 30分钟

    # 算法配置
    default_cluster_key: str = "leiden"
    xener_config: str = ""

    # 限流配置
    api_rate_limit: str = "100/minute"   # 请求频率
    api_concurrency: int = 10            # 并发连接数
    api_timeout: int = 30               # 超时秒数

    # 文件下载配置
    browse_root_dir: str = ""            # 可下载文件的根目录（绝对路径）

    class Config:
        env_file = ".env"
        # 允许从环境变量覆盖字段（不区分大小写）
        case_sensitive = False
        extra = "allow"

    def get_user_data_dir(self) -> Path:
        """获取用户数据目录的绝对路径"""
        return _resolve_path(self.user_data_dir, "USER_DATA_DIR")

    def get_temp_upload_path(self) -> Path:
        """获取临时上传目录的绝对路径"""
        return _resolve_path(self.temp_upload_path, "TEMP_UPLOAD_PATH")

    def get_frontend_dist_dir(self) -> Path | None:
        """获取前端静态文件目录的绝对路径，返回 None 表示未配置"""
        if not self.frontend_dist_dir:
            return None
        return _resolve_path(self.frontend_dist_dir, "FRONTEND_DIST_DIR")

    def get_browse_root_dir(self) -> Path | None:
        """获取文件下载根目录的绝对路径，返回 None 表示未配置"""
        if not self.browse_root_dir:
            return None
        path = _resolve_path(self.browse_root_dir, "BROWSE_ROOT_DIR")
        if not path.is_dir():
            print(f"[CONFIG WARNING] BROWSE_ROOT_DIR 指向的路径不是有效目录: {path}")
            return None
        return path


# 全局单例配置实例
settings = Settings()
