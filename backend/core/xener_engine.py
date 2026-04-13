import os
import sys
import logging
from typing import Optional, Set, List, Any

logger = logging.getLogger(__name__)


class XenerEngine:
    _instance: Optional['XenerEngine'] = None
    _xener_ann: Optional[Any] = None
    _initialized: bool = False

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def initialize(self) -> None:
        if self._initialized:
            logger.info("Xener engine already initialized")
            return

        try:
            xener_path = os.getenv('XENER_ALGORITHM_PATH', '')
            if xener_path and xener_path not in sys.path:
                sys.path.append(xener_path)
                logger.info(f"Added XENER_PATH to sys.path: {xener_path}")

            xener_config = os.getenv('XENER_CONFIG')
            if not xener_config:
                raise ValueError("XENER_CONFIG environment variable not set")

            from xener import Xener
            from xener.utils.logger import logger as xener_logger

            xener_logger.info(f"Initializing Xener with config: {xener_config}")
            self._xener_ann = Xener.init_from_yaml(xener_config)
            self._initialized = True
            logger.info("Xener engine initialized successfully")

        except Exception as e:
            logger.error(f"Failed to initialize Xener engine: {e}")
            raise

    def get_xener_ann(self) -> Any:
        if not self._initialized:
            raise RuntimeError("Xener engine not initialized")
        return self._xener_ann

    def get_available_organs(self) -> Set[str]:
        if not self._initialized:
            raise RuntimeError("Xener engine not initialized")
        return self._xener_ann.KG.available_organ_set

    def get_available_species(self) -> List[str]:
        if not self._initialized:
            raise RuntimeError("Xener engine not initialized")
        return list(self._xener_ann.blastdb.keys())

    def is_initialized(self) -> bool:
        return self._initialized

    def cleanup(self) -> None:
        logger.info("Cleaning up Xener engine")
        self._xener_ann = None
        self._initialized = False
        logger.info("Xener engine cleanup completed")


_xener_engine: Optional[XenerEngine] = None


def get_xener_engine() -> XenerEngine:
    global _xener_engine
    if _xener_engine is None:
        _xener_engine = XenerEngine()
    return _xener_engine
