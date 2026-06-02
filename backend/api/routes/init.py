import logging
from fastapi import APIRouter, HTTPException, Request

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/init", tags=["init"])


@router.get("/status")
async def get_init_status(request: Request):
    xener_engine = getattr(request.app.state, 'xener_engine', None)

    if xener_engine is None:
        return {
            "initialized": False,
            "message": "Xener engine not initialized"
        }

    if not xener_engine.is_initialized():
        return {
            "initialized": False,
            "message": "Xener engine is not initialized"
        }

    return {
        "initialized": True,
        "available_organs": list(xener_engine.get_available_organs()),
        "available_species": xener_engine.get_available_species()
    }


@router.get("/organs")
async def get_available_organs(request: Request):
    xener_engine = getattr(request.app.state, 'xener_engine', None)

    if xener_engine is None or not xener_engine.is_initialized():
        logger.warning("Attempted to access /organs but engine not initialized")
        raise HTTPException(status_code=503, detail="Xener engine not initialized")

    return {
        "organs": list(xener_engine.get_available_organs())
    }


@router.get("/species")
async def get_available_species(request: Request):
    xener_engine = getattr(request.app.state, 'xener_engine', None)

    if xener_engine is None or not xener_engine.is_initialized():
        logger.warning("Attempted to access /species but engine not initialized")
        raise HTTPException(status_code=503, detail="Xener engine not initialized")

    return {
        "species": xener_engine.get_available_species()
    }
