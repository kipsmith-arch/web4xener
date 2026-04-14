import os
import yaml
import logging
from pathlib import Path
from typing import Dict, Any
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
_USER_DATA_PATH = os.getenv('USER_DATA_PATH', '')
if not _user_data_path:
    USER_DATA_DIR = BASE_DIR / 'user_data'
else:
    USER_DATA_DIR = Path(_USER_DATA_PATH)
    if not USER_DATA_DIR.is_absolute():
        USER_DATA_DIR = BASE_DIR / USER_DATA_DIR

logger = logging.getLogger(__name__)


class AnnotationWorkflow:
    def __init__(self):
        self._xener_engine = None
        self._configured_tasks: Dict[str, bool] = {}

    def _validate_path(self, path: Path, base_dir: Path, field_name: str) -> None:
        resolved = path.resolve()
        if not str(resolved).startswith(str(base_dir.resolve())):
            raise ValueError(f"{field_name}路径不能越出用户数据目录: {path}")

    def _get_xener_engine(self):
        if self._xener_engine is None:
            from backend.core.xener_engine import get_xener_engine
            self._xener_engine = get_xener_engine()
        return self._xener_engine

    def _get_config_path(self, label: str) -> Path:
        workspace_path = USER_DATA_DIR / label
        return workspace_path / "data_info.yaml"

    def _load_config(self, label: str) -> Dict[str, Any]:
        config_path = self._get_config_path(label)
        if not config_path.exists():
            raise FileNotFoundError(f"配置文件不存在: {config_path}")

        with open(config_path, 'r', encoding='utf-8') as f:
            return yaml.safe_load(f)

    def _save_config(self, label: str, config: Dict[str, Any]) -> None:
        config_path = self._get_config_path(label)
        with open(config_path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

    def _setup_logging(self, label: str, outdir: Path) -> None:
        if label in self._configured_tasks:
            return

        from xener.utils.logger import add_file_handler, logger as xener_logger
        log_file = outdir / "xener.log"
        add_file_handler(xener_logger, log_file, disable_console=True, overwrite=False)
        self._configured_tasks[label] = True

    def _compute_pca(self, adata: Any) -> bool:
        import scanpy as sc
        if 'X_pca' not in adata.obsm.keys():
            logger.info('计算PCA')
            sc.pp.pca(adata)
            return True
        return False

    def _compute_neighbors(self, adata: Any) -> bool:
        import scanpy as sc
        if 'connectivities' not in adata.obsp.keys():
            logger.info('计算neighbors')
            sc.pp.neighbors(adata)
            return True
        return False

    def _compute_leiden(self, adata: Any, config: Dict[str, Any]) -> bool:
        import scanpy as sc
        if config.get('cluster_key', None) is None:
            logger.info('执行leiden聚类')
            sc.tl.leiden(adata, flavor="igraph", n_iterations=-1)
            config['cluster_key'] = 'leiden'
            return True
        return False

    def _compute_umap(self, adata: Any) -> bool:
        import scanpy as sc
        if 'X_umap' not in adata.obsm or adata.obsm['X_umap'].shape[1] != 2:
            logger.info('计算UMAP')
            sc.tl.umap(adata)
            return True
        return False

    def _save_adata(self, xener_ann: Any, adata: Any, h5ad_path: str) -> None:
        logger.info(f"保存h5ad文件: {h5ad_path}")
        xener_ann.write_h5ad(adata, h5ad_path)

    def init_task(self, label: str) -> Dict[str, Any]:
        try:
            config = self._load_config(label)

            config['status'] = 'init'
            config['error_msg'] = ''

            non_model_h5ad = config.get('non_model_h5ad', None)
            if not non_model_h5ad:
                raise ValueError("配置文件缺少 non_model_h5ad 字段")

            outdir = USER_DATA_DIR / config['outdir']
            self._validate_path(outdir, USER_DATA_DIR, 'outdir')
            outdir.mkdir(parents=True, exist_ok=True)

            self._setup_logging(label, outdir)

            xener_engine = self._get_xener_engine()
            xener_ann = xener_engine.get_xener_ann()

            h5ad_path = USER_DATA_DIR / non_model_h5ad
            self._validate_path(h5ad_path, USER_DATA_DIR, 'non_model_h5ad')
            if not h5ad_path.exists():
                raise FileNotFoundError(f"h5ad文件不存在: {h5ad_path}")

            logger.info(f"读取h5ad文件: {h5ad_path}")
            adata = xener_ann.read_h5ad(str(h5ad_path))

            self._compute_pca(adata)
            self._compute_neighbors(adata)
            self._compute_leiden(adata, config)
            self._compute_umap(adata)

            self._save_adata(xener_ann, adata, str(h5ad_path))

            cluster_key = config['cluster_key']
            logger.info(f"初始化任务完成, cluster_key: {cluster_key}")

            config['status'] = 'get_markers'
            config['error_msg'] = ''

            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "cluster_key": cluster_key,
                "message": "初始化任务完成"
            }

        except Exception as e:
            logger.error(f"初始化任务失败: {e}")
            try:
                if 'config' in dir() and config is not None:
                    config['status'] = 'init'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
            except Exception:
                pass

            return {
                "success": False,
                "label": label,
                "status": "init",
                "error_msg": str(e),
                "message": f"初始化任务失败: {str(e)}"
            }


annotation_workflow = AnnotationWorkflow()
