"""
文件下载 API 路由模块

提供静态文件下载功能:
- GET /api/public/download?file=<filename> - 下载指定文件
"""
import logging
import re
from pathlib import Path
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from backend.core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/public", tags=["public-file"])

# 允许的文件名字符正则：字母、数字、下划线、连字符、点号、空格
SAFE_FILENAME_PATTERN = re.compile(r'^[\w\-\. ]+$')


def _get_public_root() -> Path:
    """获取文件下载根目录，不存在则返回 None"""
    root = settings.get_public_file_dir()
    return root


def _validate_filename(filename: str) -> str:
    """验证文件名格式，返回验证后的文件名或抛出 HTTPException"""
    if not filename or not filename.strip():
        raise HTTPException(status_code=400, detail="文件名不能为空")

    # 禁止包含路径分隔符
    if '/' in filename or '\\' in filename:
        logger.warning(f"路径遍历尝试: {filename}")
        raise HTTPException(status_code=403, detail="不支持的路径格式")

    # 禁止隐藏文件
    if filename.startswith('.'):
        logger.warning(f"隐藏文件访问尝试: {filename}")
        raise HTTPException(status_code=403, detail="隐藏文件不可下载")

    # 验证文件名格式
    if not SAFE_FILENAME_PATTERN.match(filename):
        logger.warning(f"非法文件名格式: {filename}")
        raise HTTPException(status_code=400, detail="文件名格式无效")

    return filename


@router.get("/download")
async def download_file(file: str = Query(..., description="要下载的文件名")):
    """
    下载配置目录下的文件

    Args:
        file: 要下载的文件名（仅支持配置目录根下的文件）

    Returns:
        FileResponse: 文件流

    Raises:
        HTTPException: 400 - 文件名格式无效
        HTTPException: 403 - 路径遍历尝试或隐藏文件
        HTTPException: 404 - 文件不存在
        HTTPException: 503 - 功能未配置
    """
    # 检查功能是否已配置
    public_root = _get_public_root()
    if public_root is None:
        raise HTTPException(
            status_code=503,
            detail="文件下载功能未配置，请联系管理员设置 PUBLIC_FILE_DIR"
        )

    # 验证文件名
    safe_filename = _validate_filename(file)

    # 构建文件路径
    file_path = public_root / safe_filename

    # 双重检查：确保文件在允许的目录内
    try:
        resolved_path = file_path.resolve()
        resolved_root = public_root.resolve()
        resolved_path.relative_to(resolved_root)
    except ValueError:
        logger.warning(f"路径遍历尝试被拦截: {file_path}")
        raise HTTPException(status_code=403, detail="访问被拒绝")

    # 检查文件是否存在
    if not resolved_path.is_file():
        raise HTTPException(status_code=404, detail=f"文件不存在: {safe_filename}")

    # 获取文件扩展名用于 Content-Type
    ext = resolved_path.suffix.lower()
    media_types = {
        '.txt': 'text/plain',
        '.csv': 'text/csv',
        '.json': 'application/json',
        '.xml': 'application/xml',
        '.zip': 'application/zip',
        '.tar': 'application/x-tar',
        '.gz': 'application/gzip',
        '.pdf': 'application/pdf',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
    }
    media_type = media_types.get(ext, 'application/octet-stream')

    logger.info(f"文件下载: {resolved_path}")

    return FileResponse(
        resolved_path,
        media_type=media_type,
        filename=safe_filename,
        headers={"Content-Disposition": f"attachment; filename=\"{safe_filename}\""}
    )
