import logging
from typing import List
from fastapi import APIRouter, HTTPException, Body
from pydantic import BaseModel

from backend.services.config_service import config_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["config"])


class LabelValidationRequest(BaseModel):
    label: str


@router.get("/config/options")
async def get_config_options():
    result = config_service.get_config_options()
    
    if not result["success"]:
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to get config options"))
    
    return result


@router.post("/config/validate-label")
async def validate_label(request: LabelValidationRequest = Body(...)):
    result = config_service.validate_label(request.label)
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("message", "Validation failed"))
    
    return {
        "valid": result["valid"],
        "message": result["message"]
    }
