import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Form, Query
from fastapi.responses import JSONResponse

from backend.services.file_handler import FileHandler

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["upload"])

file_handler = FileHandler()

CHUNK_SIZE = 5 * 1024 * 1024
CHUNK_THRESHOLD = 100 * 1024 * 1024


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    file_type: str = Form(...)
):
    if file_type not in ['h5ad', 'fasta']:
        raise HTTPException(status_code=400, detail="Invalid file type")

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
            "message": "File uploaded successfully",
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
        logger.error(f"File upload failed: {e}")
        raise HTTPException(status_code=500, detail="File upload failed. Please try again later.")


@router.post("/upload/validate")
async def validate_file(
    file: UploadFile = File(...),
    file_type: str = Form(...)
):
    if file_type not in ['h5ad', 'fasta']:
        raise HTTPException(status_code=400, detail="Invalid file type")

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
            "message": "File validation passed (actual size will be verified during upload)"
        })

    except Exception as e:
        logger.error(f"File validation failed: {e}")
        return JSONResponse(content={
            "valid": False,
            "error": "Validation failed"
        })


@router.delete("/upload/cleanup")
async def cleanup_upload(temp_path: str):
    success = file_handler.cleanup_temp_file(temp_path)

    if success:
        return JSONResponse(content={
            "success": True,
            "message": "Temporary file cleaned up successfully"
        })
    else:
        return JSONResponse(content={
            "success": False,
            "message": "Temporary file cleanup failed"
        })


@router.post("/upload/chunk")
async def upload_chunk(
    upload_id: str = Form(...),
    chunk_index: int = Form(...),
    total_chunks: int = Form(...),
    filename: str = Form(...),
    chunk: UploadFile = File(...)
):
    try:
        file_ext = filename.split('.')[-1].lower() if '.' in filename else ''
        allowed_exts = {'h5ad': ['h5ad'], 'fasta': ['fa', 'fasta']}

        is_valid_ext = False
        for file_type, exts in allowed_exts.items():
            if file_ext in exts:
                is_valid_ext = True
                break

        if not is_valid_ext:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file extension '{file_ext}', only .h5ad, .fa, .fasta are supported"
            )

        chunk_content = await chunk.read()

        if len(chunk_content) > CHUNK_SIZE:
            raise HTTPException(status_code=400, detail=f"Chunk size exceeds limit {CHUNK_SIZE // (1024 * 1024)}MB")

        result = await file_handler.save_chunk(upload_id, chunk_index, chunk_content)

        return JSONResponse(content={
            "success": True,
            "message": "Chunk uploaded successfully",
            "data": {
                "upload_id": result['upload_id'],
                "chunk_index": result['chunk_index'],
                "size": result['size'],
                "status": "uploaded"
            }
        })

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Chunk upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"Chunk upload failed: {str(e)}")


@router.post("/upload/merge")
async def merge_chunks(
    upload_id: str = Form(...),
    filename: str = Form(...),
    total_chunks: int = Form(...),
    expected_md5: str = Form(None)
):
    try:
        result = file_handler.merge_chunks(upload_id, filename, total_chunks, expected_md5)

        return JSONResponse(content={
            "success": True,
            "message": result['message'],
            "data": {
                "filename": result['filename'],
                "filepath": result['filepath'],
                "md5": result['md5'],
                "status": result['status']
            }
        })

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Chunk merge failed: {e}")
        raise HTTPException(status_code=500, detail=f"Chunk merge failed: {str(e)}")


@router.get("/upload/status")
async def get_upload_status(
    upload_id: str = Query(...),
    total_chunks: int = Query(...)
):
    try:
        result = file_handler.get_upload_status(upload_id, total_chunks)

        return JSONResponse(content={
            "success": True,
            "data": result
        })

    except Exception as e:
        logger.error(f"Failed to get upload status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get upload status: {str(e)}")


@router.post("/upload/cleanup-old")
async def cleanup_old_uploads(max_age_hours: int = Query(24)):
    try:
        cleaned_count = file_handler.cleanup_old_chunks(max_age_hours)

        return JSONResponse(content={
            "success": True,
            "message": f"Successfully cleaned {cleaned_count} expired upload sessions",
            "data": {
                "cleaned_count": cleaned_count
            }
        })

    except Exception as e:
        logger.error(f"Failed to cleanup old uploads: {e}")
        raise HTTPException(status_code=500, detail=f"Cleanup failed: {str(e)}")
