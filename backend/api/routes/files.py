import logging
from typing import List
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from fastapi.responses import JSONResponse

from backend.services.file_handler import FileHandler

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["upload"])

file_handler = FileHandler()


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    file_type: str = Form(...)
):
    if file_type not in ['h5ad', 'fasta']:
        raise HTTPException(status_code=400, detail="无效的文件类型")

    try:
        is_valid, error_message = file_handler.validate_upload(
            file.filename,
            file_type,
            0
        )

        if not is_valid:
            raise HTTPException(status_code=400, detail=error_message)

        result = await file_handler.save_temp_file(file, file_type)

        return JSONResponse(content={
            "success": True,
            "message": "文件上传成功",
            "data": {
                "temp_path": result['temp_path'],
                "original_filename": result['original_filename'],
                "size": result['size'],
                "file_type": result['file_type']
            }
        })

    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"文件上传失败: {e}")
        raise HTTPException(status_code=500, detail="文件上传失败，请稍后重试")


@router.post("/upload/validate")
async def validate_file(
    file: UploadFile = File(...),
    file_type: str = Form(...)
):
    if file_type not in ['h5ad', 'fasta']:
        raise HTTPException(status_code=400, detail="无效的文件类型")

    try:
        is_valid, error_message = file_handler.validate_upload(
            file.filename,
            file_type,
            0
        )

        if not is_valid:
            return JSONResponse(content={
                "valid": False,
                "error": error_message
            })

        return JSONResponse(content={
            "valid": True,
            "message": "文件验证通过（实际大小将在上传时验证）"
        })

    except Exception as e:
        logger.error(f"文件验证失败: {e}")
        return JSONResponse(content={
            "valid": False,
            "error": "验证失败"
        })


@router.delete("/upload/cleanup")
async def cleanup_upload(temp_path: str):
    success = file_handler.cleanup_temp_file(temp_path)

    if success:
        return JSONResponse(content={
            "success": True,
            "message": "临时文件清理成功"
        })
    else:
        return JSONResponse(content={
            "success": False,
            "message": "临时文件清理失败"
        })
