import yaml
import logging
import threading
from pathlib import Path
from typing import Dict, Any
import pandas as pd

from backend.core.config import settings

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
        workspace_path = settings.get_user_data_dir() / label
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

    def _get_debug_params_path(self, label: str) -> Path:
        workspace_path = settings.get_user_data_dir() / label
        return workspace_path / "debug_params.yaml"

    def _load_debug_params(self, label: str) -> dict:
        path = self._get_debug_params_path(label)
        if path.exists():
            with open(path, 'r', encoding='utf-8') as f:
                return yaml.safe_load(f) or {}
        return {}

    def _save_debug_params(self, label: str, debug_params: dict) -> None:
        path = self._get_debug_params_path(label)
        with open(path, 'w', encoding='utf-8') as f:
            yaml.dump(debug_params, f, default_flow_style=False, allow_unicode=True)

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
        existing = adata.obsm.get('X_umap', None)
        if existing is None or existing.shape[1] != 2:
            logger.info('计算UMAP')
            sc.tl.umap(adata)
            return True
        return False

    def _save_adata(self, xener_ann: Any, adata: Any, h5ad_path: str) -> None:
        logger.info(f"保存h5ad文件: {h5ad_path}")
        xener_ann.write_h5ad(adata, h5ad_path)

    def _save_adata_background(self, xener_ann: Any, adata: Any, h5ad_path: str) -> None:
        """后台线程保存 h5ad，失败仅记录日志不中断流水线"""

        def _save():
            try:
                self._save_adata(xener_ann, adata, h5ad_path)
                logger.info("后台 h5ad 保存完成")
            except Exception as e:
                logger.error(f"后台 h5ad 保存失败: {e}")

        threading.Thread(target=_save, daemon=True, name="h5ad-save").start()

    def _prepare_workspace(self, label: str, config: Dict[str, Any]):
        """准备工作空间：验证路径、创建目录、设置日志"""
        non_model_h5ad = config.get('non_model_h5ad', None)
        if not non_model_h5ad:
            raise ValueError("配置文件缺少 non_model_h5ad 字段")

        user_data_dir = settings.get_user_data_dir()
        outdir = user_data_dir / config['outdir']
        self._validate_path(outdir, user_data_dir, 'outdir')
        outdir.mkdir(parents=True, exist_ok=True)

        self._setup_logging(label, outdir)

        xener_engine = self._get_xener_engine()
        xener_ann = xener_engine.get_xener_ann()

        h5ad_path = user_data_dir / non_model_h5ad
        self._validate_path(h5ad_path, user_data_dir, 'non_model_h5ad')
        if not h5ad_path.exists():
            raise FileNotFoundError(f"h5ad文件不存在: {h5ad_path}")

        return outdir, xener_ann, h5ad_path

    def init_task(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            config['status'] = 'init'
            config['error_msg'] = ''

            outdir, xener_ann, h5ad_path = self._prepare_workspace(label, config)

            logger.info(f"读取h5ad文件: {h5ad_path}")
            adata = xener_ann.read_h5ad(str(h5ad_path))

            self._compute_pca(adata)
            self._compute_neighbors(adata)
            self._compute_leiden(adata, config)
            self._compute_umap(adata)

            cluster_key = config['cluster_key']

            # h5ad 保存移入后台线程（不阻塞流水线）
            self._save_adata_background(xener_ann, adata, str(h5ad_path))

            # 使用内存 adata 计算 markers（消除 write-read 往返）
            debug_params = self._load_debug_params(label)
            logger.info("获取标记基因（内存中计算）")
            marker_gene, debug_gm = xener_ann.get_markers(adata, cluster_key)
            debug_params['get_markers'] = debug_gm
            self._save_debug_params(label, debug_params)
            markers_file = outdir / 'markers.zip'
            marker_gene.to_csv(markers_file, index=False)
            config['marker_gene'] = str(markers_file)
            logger.info(f"标记基因已保存到: {markers_file}")

            # 预生成 xener_result.zip（UMAP 坐标 + cluster_key 列）
            umap_df = pd.DataFrame(
                adata.obsm['X_umap'],
                columns=['UMAP_1', 'UMAP_2'],
                index=adata.obs_names
            )
            result_df = pd.concat(
                [umap_df, adata.obs[[cluster_key]].copy()], axis=1
            )
            xener_result_file = outdir / 'xener_result.zip'
            result_df.to_csv(xener_result_file)
            logger.info(f"xener_result.zip 初始版本已保存到: {xener_result_file}")

            logger.info(f"初始化任务完成, cluster_key: {cluster_key}")

            # 跳过 get_markers 步骤，直达 get_gene_weight
            config['status'] = 'get_gene_weight'
            config['error_msg'] = ''

            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "cluster_key": cluster_key,
                "marker_gene_file": str(markers_file),
                "message": "初始化任务完成"
            }

        except Exception as e:
            logger.error(f"初始化任务失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'failed'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception:
                    pass

            return {
                "success": False,
                "label": label,
                "status": "failed",
                "error_msg": str(e),
                "message": f"初始化任务失败: {str(e)}"
            }

    def get_markers(self, label: str) -> Dict[str, Any]:
        """断点恢复专用：正常流水线已跳过此步骤，仅当 markers.zip 缺失时重新计算"""
        config = None
        try:
            config = self._load_config(label)

            config['status'] = 'get_markers'
            config['error_msg'] = ''

            outdir, xener_ann, h5ad_path = self._prepare_workspace(label, config)

            cluster_key = config.get('cluster_key', 'leiden')

            marker_gene_path = config.get('marker_gene', None)
            if marker_gene_path and Path(marker_gene_path).exists():
                logger.info(f"读取已存在的标记基因文件: {marker_gene_path}")
                marker_gene = pd.read_csv(marker_gene_path)
            else:
                logger.info("markers.zip 不存在，重新读取 h5ad 计算标记基因")
                adata = xener_ann.read_h5ad(str(h5ad_path))

                debug_params = self._load_debug_params(label)
                marker_gene, debug_gm = xener_ann.get_markers(adata, cluster_key)
                debug_params['get_markers'] = debug_gm
                self._save_debug_params(label, debug_params)
                markers_file = outdir / 'markers.zip'
                marker_gene.to_csv(markers_file, index=False)
                config['marker_gene'] = str(markers_file)
                logger.info(f"标记基因已保存到: {markers_file}")

            config['status'] = 'get_gene_weight'
            config['error_msg'] = ''

            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "marker_gene_file": config.get('marker_gene', ''),
                "message": "获取标记基因完成"
            }

        except Exception as e:
            logger.error(f"获取标记基因失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'get_markers'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception:
                    pass

            return {
                "success": False,
                "label": label,
                "status": "get_markers",
                "error_msg": str(e),
                "message": f"获取标记基因失败: {str(e)}"
            }

    def get_gene_weight(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            config['status'] = 'get_gene_weight'
            config['error_msg'] = ''

            user_data_dir = settings.get_user_data_dir()

            marker_weight_path = config.get('marker_weight', None)
            if marker_weight_path and Path(marker_weight_path).exists():
                logger.info(f"读取已存在的基因权重文件: {marker_weight_path}")
            else:
                marker_gene_path = config.get('marker_gene', None)
                if not marker_gene_path:
                    raise ValueError("配置文件缺少 marker_gene 字段")

                outdir = user_data_dir / config['outdir']
                self._validate_path(outdir, user_data_dir, 'outdir')
                outdir.mkdir(parents=True, exist_ok=True)

                self._setup_logging(label, outdir)

                marker_gene = pd.read_csv(marker_gene_path)
                logger.info(f"读取标记基因文件: {marker_gene_path}")

                debug_params = self._load_debug_params(label)

                xener_engine = self._get_xener_engine()
                xener_ann = xener_engine.get_xener_ann()
                marker_weight, debug_gw = xener_ann.get_gene_weight(marker_gene)
                debug_params['get_gene_weight'] = debug_gw

                marker_weight_file = outdir / 'marker_weight.zip'
                marker_weight.to_csv(marker_weight_file, index=False)
                config['marker_weight'] = str(marker_weight_file)
                logger.info(f"基因权重已保存到: {marker_weight_file}")

                self._save_debug_params(label, debug_params)

            config['status'] = 'mapping'
            config['error_msg'] = ''

            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "marker_weight_file": config.get('marker_weight', ''),
                "message": "计算基因权重完成"
            }

        except Exception as e:
            logger.error(f"计算基因权重失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'get_gene_weight'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception:
                    pass

            return {
                "success": False,
                "label": label,
                "status": "get_gene_weight",
                "error_msg": str(e),
                "message": f"计算基因权重失败: {str(e)}"
            }

    def mapping(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            gene_homolo_weight_path = config.get('gene_homolo_weight', None)
            user_data_dir = settings.get_user_data_dir()
            if gene_homolo_weight_path:
                gene_homolo_weight_path = Path(gene_homolo_weight_path)
                self._validate_path(gene_homolo_weight_path, user_data_dir, 'gene_homolo_weight')
                if gene_homolo_weight_path.exists():
                    logger.info(f"读取已存在的同源映射结果文件: {gene_homolo_weight_path}")
                    pd.read_csv(gene_homolo_weight_path)
            else:
                marker_weight_path = config.get('marker_weight', None)
                if not marker_weight_path or not str(marker_weight_path).strip():
                    raise ValueError("配置文件缺少 marker_weight 字段")

                outdir = user_data_dir / config['outdir']
                self._validate_path(outdir, user_data_dir, 'outdir')
                outdir.mkdir(parents=True, exist_ok=True)

                self._setup_logging(label, outdir)

                marker_weight = pd.read_csv(marker_weight_path)
                logger.info(f"读取基因权重文件: {marker_weight_path}")

                non_model_fasta = config.get('non_model_fasta', None)
                if not non_model_fasta or not str(non_model_fasta).strip():
                    raise ValueError("配置文件缺少 non_model_fasta 字段")
                non_model_fasta = user_data_dir / non_model_fasta

                model_species = config.get('model_species', None)
                if not model_species or not isinstance(model_species, list) or len(model_species) == 0:
                    raise ValueError("配置文件缺少 model_species 字段或格式无效")

                logger.info("同源映射")

                debug_params = self._load_debug_params(label)

                xener_engine = self._get_xener_engine()
                xener_ann = xener_engine.get_xener_ann()
                xener_ann.blastp_result_path = None
                gene_homolo_weight, debug_map = xener_ann.mapping(marker_weight, non_model_fasta, model_species, outdir)
                debug_params['mapping'] = debug_map

                gene_homolo_weight_file = outdir / 'gene_homolo_weight.zip'
                gene_homolo_weight.to_csv(gene_homolo_weight_file, index=False)
                config['gene_homolo_weight'] = str(gene_homolo_weight_file)
                logger.info(f"同源映射结果已保存到: {gene_homolo_weight_file}")

                self._save_debug_params(label, debug_params)

            config['status'] = 'get_topk_gene'
            config['error_msg'] = ''
            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "gene_homolo_weight_file": config.get('gene_homolo_weight', ''),
                "message": "同源映射完成"
            }

        except Exception as e:
            logger.error(f"同源映射失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'mapping'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception as save_err:
                    logger.error(f"保存配置失败: {save_err}")

            return {
                "success": False,
                "label": label,
                "status": "mapping",
                "error_msg": str(e),
                "message": f"同源映射失败: {str(e)}"
            }

    def get_topk_gene(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            config['status'] = 'get_topk_gene'
            config['error_msg'] = ''

            user_data_dir = settings.get_user_data_dir()

            topk_markers_path = config.get('topk_markers', None)
            if topk_markers_path:
                topk_markers_path = Path(topk_markers_path)
                self._validate_path(topk_markers_path, user_data_dir, 'topk_markers')
                if topk_markers_path.exists():
                    logger.info(f"读取已存在的Top基因文件: {topk_markers_path}")
                    pd.read_csv(topk_markers_path)
            else:
                gene_homolo_weight_path = config.get('gene_homolo_weight', None)
                if not gene_homolo_weight_path or not str(gene_homolo_weight_path).strip():
                    raise ValueError("配置文件缺少 gene_homolo_weight 字段")

                outdir = user_data_dir / config['outdir']
                self._validate_path(outdir, user_data_dir, 'outdir')
                outdir.mkdir(parents=True, exist_ok=True)

                self._setup_logging(label, outdir)

                gene_homolo_weight = pd.read_csv(gene_homolo_weight_path)
                logger.info(f"读取同源映射结果文件: {gene_homolo_weight_path}")

                debug_params = self._load_debug_params(label)

                xener_engine = self._get_xener_engine()
                xener_ann = xener_engine.get_xener_ann()
                topk_markers, debug_topk = xener_ann.get_topk_gene(gene_homolo_weight)
                debug_params['get_topk_gene'] = debug_topk

                topk_markers_file = outdir / 'topk_markers.zip'
                topk_markers.to_csv(topk_markers_file, index=False)
                config['topk_markers'] = str(topk_markers_file)
                logger.info(f"Top基因已保存到: {topk_markers_file}")

                self._save_debug_params(label, debug_params)

            config['status'] = 'cell_annotation'
            config['error_msg'] = ''
            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "topk_markers_file": config.get('topk_markers', ''),
                "message": "获取Top基因完成"
            }

        except Exception as e:
            logger.error(f"获取Top基因失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'get_topk_gene'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception as save_err:
                    logger.error(f"保存配置失败: {save_err}")

            return {
                "success": False,
                "label": label,
                "status": "get_topk_gene",
                "error_msg": str(e),
                "message": f"获取Top基因失败: {str(e)}"
            }

    def cell_annotation(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            config['status'] = 'cell_annotation'
            config['error_msg'] = ''

            user_data_dir = settings.get_user_data_dir()

            # AC2: 跳过已计算的细胞注释
            celltype_weight_path = config.get('celltype_weight', None)
            if celltype_weight_path:
                celltype_weight_path = Path(celltype_weight_path)
                self._validate_path(celltype_weight_path, user_data_dir, 'celltype_weight')
                if celltype_weight_path.exists():
                    logger.info("细胞注释")
                    logger.info(f"读取已存在的细胞注释结果: celltype_weight={celltype_weight_path}")
                    config['status'] = 'saving'
                    config['error_msg'] = ''
                    self._save_config(label, config)
                    return {
                        "success": True,
                        "label": label,
                        "status": "saving",
                        "celltype_weight_file": str(celltype_weight_path),
                        "message": "细胞注释完成（使用缓存）"
                    }
            else:
                topk_markers_path = config.get('topk_markers', None)
                if not topk_markers_path or not str(topk_markers_path).strip():
                    raise ValueError("配置文件缺少 topk_markers 字段")

                outdir = user_data_dir / config['outdir']
                self._validate_path(outdir, user_data_dir, 'outdir')
                outdir.mkdir(parents=True, exist_ok=True)

                self._setup_logging(label, outdir)

                topk_markers = pd.read_csv(topk_markers_path)
                logger.info(f"读取Top基因文件: {topk_markers_path}")

                # 创建 annotation 目录
                annotation_info_path = outdir / 'annotation'
                annotation_info_path.mkdir(parents=True, exist_ok=True)

                # 获取配置参数
                organ = config.get('organ', None)

                debug_params = self._load_debug_params(label)

                xener_engine = self._get_xener_engine()
                xener_ann = xener_engine.get_xener_ann()
                cluster2celltype, cluster2max_initweight_celltype, celltype_weight, debug_ann = xener_ann.cell_annotation(
                    topk_markers, annotation_info_path, organ)
                debug_params['cell_annotation'] = debug_ann

                if celltype_weight is None:
                    raise ValueError("cell_annotation 返回值为 None")

                # 保存结果文件
                celltype_weight_file = outdir / 'celltype_weight.zip'
                cluster2celltype_file = outdir / 'cluster2celltype.yaml'

                celltype_weight.to_csv(celltype_weight_file, index=False)
                # 强制转化，如果是np类型yaml会报错
                cluster2celltype = {str(k): v for k, v in cluster2celltype.items()}
                with open(cluster2celltype_file, 'w', encoding='utf-8') as f:
                    yaml.dump(cluster2celltype, f, default_flow_style=False, allow_unicode=True)
                config['celltype_weight'] = str(celltype_weight_file)
                config['cluster2celltype'] = str(cluster2celltype_file)
                logger.info(f"细胞类型权重已保存到: {celltype_weight_file}")
                logger.info(f"聚类到细胞类型映射已保存到: {cluster2celltype_file}")

                self._save_debug_params(label, debug_params)

            config['status'] = 'saving'
            config['error_msg'] = ''
            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "celltype_weight_file": config.get('celltype_weight', ''),
                "message": "细胞注释完成"
            }

        except Exception as e:
            logger.error(f"细胞注释失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'cell_annotation'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception as save_err:
                    logger.error(f"保存配置失败: {save_err}")

            return {
                "success": False,
                "label": label,
                "status": "cell_annotation",
                "error_msg": str(e),
                "message": f"细胞注释失败: {str(e)}"
            }

    def save_results(self, label: str) -> Dict[str, Any]:
        config = None
        try:
            config = self._load_config(label)

            # AC2: 跳过已保存的结果
            if config.get('status') == 'finished':
                logger.info("保存结果已完成，跳过")
                return {
                    "success": True,
                    "label": label,
                    "status": config['status'],
                    "message": "保存结果已完成，跳过"
                }

            config['status'] = 'saving'
            config['error_msg'] = ''
            self._save_config(label, config)

            user_data_dir = settings.get_user_data_dir()

            cluster_key = config.get('cluster_key', 'leiden')
            cluster2celltype_path = config.get('cluster2celltype', None)

            if not cluster2celltype_path:
                raise ValueError("配置文件缺少 cluster2celltype 字段")

            cluster2celltype_path = Path(cluster2celltype_path)
            self._validate_path(cluster2celltype_path, user_data_dir, 'cluster2celltype')
            with open(cluster2celltype_path, 'r', encoding='utf-8') as f:
                cluster2celltype = yaml.safe_load(f)

            outdir = user_data_dir / config['outdir']
            self._validate_path(outdir, user_data_dir, 'outdir')
            outdir.mkdir(parents=True, exist_ok=True)

            xener_result_file = outdir / 'xener_result.zip'

            if xener_result_file.exists():
                # 优化路径：读取小 CSV 追加 xener 列，不再读取 h5ad
                logger.info("从 xener_result.zip 缓存读取（跳过 h5ad）")
                result_df = pd.read_csv(xener_result_file, index_col=0)
                result_df[cluster_key] = result_df[cluster_key].astype(str)
                result_df['xener'] = result_df[cluster_key].map(cluster2celltype)
            else:
                # 回退路径：旧任务 init 未预生成 xener_result.zip，读 h5ad 提取
                logger.info("xener_result.zip 不存在，回退到读取 h5ad")
                _, xener_ann, h5ad_path = self._prepare_workspace(label, config)

                adata = xener_ann.read_h5ad(str(h5ad_path))

                adata.obs[cluster_key] = adata.obs[cluster_key].astype(str)
                adata.obs['xener'] = adata.obs[cluster_key].map(cluster2celltype)

                umap_df = pd.DataFrame(
                    adata.obsm['X_umap'],
                    columns=['UMAP_1', 'UMAP_2'],
                    index=adata.obs_names
                )
                result_df = pd.concat(
                    [umap_df, adata.obs[[cluster_key, 'xener']].copy()], axis=1
                )

            # 写入最终 xener_result.zip（包含 UMAP_1, UMAP_2, cluster_key, xener）
            result_df.to_csv(xener_result_file)
            logger.info(f"xener结果已保存到: {xener_result_file}")

            # 保存配置到task_config.yaml
            task_config_file = outdir / 'task_config.yaml'
            with open(task_config_file, 'w', encoding='utf-8') as f:
                yaml.dump(config, f, default_flow_style=False, allow_unicode=True)
            logger.info(f"任务配置已保存到: {task_config_file}")

            # 更新status为finished
            config['status'] = 'finished'
            self._save_config(label, config)

            return {
                "success": True,
                "label": label,
                "status": config['status'],
                "xener_result_file": str(xener_result_file),
                "task_config_file": str(task_config_file),
                "message": "保存结果完成"
            }

        except Exception as e:
            logger.error(f"保存结果失败: {e}")
            if config is not None:
                try:
                    config['status'] = 'saving'
                    config['error_msg'] = str(e)
                    self._save_config(label, config)
                except Exception as save_err:
                    logger.error(f"保存配置失败: {save_err}")

            return {
                "success": False,
                "label": label,
                "status": "saving",
                "error_msg": str(e),
                "message": f"保存结果失败: {str(e)}"
            }


annotation_workflow = AnnotationWorkflow()
