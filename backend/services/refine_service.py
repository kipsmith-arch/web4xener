import gc
import logging
from pathlib import Path
from typing import Dict, Any, List
import pandas as pd

from backend.core.config import settings

logger = logging.getLogger(__name__)


class RefineService:
    def __init__(self):
        self._xener_engine = None

    def _get_xener_engine(self):
        if self._xener_engine is None:
            from backend.core.xener_engine import get_xener_engine
            self._xener_engine = get_xener_engine()
        return self._xener_engine

    def _validate_path(self, path: Path, base_dir: Path, field_name: str) -> None:
        resolved = path.resolve()
        if not str(resolved).startswith(str(base_dir.resolve())):
            raise ValueError(f"{field_name}路径不能越出用户数据目录: {path}")

    def _load_config(self, label: str) -> Dict[str, Any]:
        config_path = settings.get_user_data_dir() / label / "data_info.yaml"
        if not config_path.exists():
            raise FileNotFoundError(f"配置文件不存在: {config_path}")

        import yaml
        with open(config_path, 'r', encoding='utf-8') as f:
            return yaml.safe_load(f)

    def refine_single_cluster(
        self,
        label: str,
        cluster_id: str,
        celltype1: str,
        celltype2: str
    ) -> Dict[str, Any]:
        """
        对指定簇执行细分分析

        参考 design.md 第244-283行
        """
        try:
            # 加载任务配置
            config = self._load_config(label)

            # 获取必要参数
            non_model_h5ad = config.get('non_model_h5ad', None)
            if not non_model_h5ad:
                raise ValueError("配置文件缺少 non_model_h5ad 字段")

            gene_homolo_weight_path = config.get('gene_homolo_weight', None)
            if not gene_homolo_weight_path:
                raise ValueError("配置文件缺少 gene_homolo_weight 字段")

            cluster_key = config.get('cluster_key', 'leiden')
            organ = config.get('organ', None)
            if not organ:
                raise ValueError("配置文件缺少 organ 字段")

            # 验证路径
            h5ad_path = settings.get_user_data_dir() / non_model_h5ad
            self._validate_path(h5ad_path, settings.get_user_data_dir(), 'non_model_h5ad')
            if not h5ad_path.exists():
                raise FileNotFoundError(f"h5ad文件不存在: {h5ad_path}")

            gene_homolo_weight_path = Path(gene_homolo_weight_path)
            self._validate_path(gene_homolo_weight_path, settings.get_user_data_dir(), 'gene_homolo_weight')
            if not gene_homolo_weight_path.exists():
                raise FileNotFoundError(f"gene_homolo_weight文件不存在: {gene_homolo_weight_path}")

            outdir = settings.get_user_data_dir() / config['outdir']
            self._validate_path(outdir, settings.get_user_data_dir(), 'outdir')

            # 创建 refine_output 目录
            refine_output_path = outdir / 'refine_output'
            refine_output_path.mkdir(parents=True, exist_ok=True)

            # 读取 xener_result.zip 获取子簇数据
            xener_result_path = outdir / 'xener_result.zip'
            if xener_result_path.exists():
                umap_df = pd.read_csv(xener_result_path, index_col=0)
                sub_cluster = umap_df[umap_df[cluster_key].astype(str) == str(cluster_id)].copy()
                logger.info(f"子簇形状: {sub_cluster.shape}")
                if sub_cluster.empty:
                    raise ValueError(f"指定的簇ID {cluster_id} 在xener结果中不存在或为空")
            else:
                raise FileNotFoundError(f"xener_result文件不存在: {xener_result_path}")

            # 读取 gene_homolo_weight
            gene_homolo_weight = pd.read_csv(gene_homolo_weight_path)
            logger.info(f"读取gene_homolo_weight: {gene_homolo_weight_path}")

            # 构建 celltypes 列表并排序
            celltypes = sorted([celltype1, celltype2])
            type_str = '__'.join(celltypes)  # 使用双下划线分隔，避免细胞类型名称中的连字符干扰

            # 调用细分算法
            logger.info(f"执行细分分析: cluster={cluster_id}, celltypes={celltypes}")
            xener_engine = self._get_xener_engine()
            xener_ann = xener_engine.get_xener_ann()

            # 读取 h5ad 文件
            logger.info(f"读取h5ad文件: {h5ad_path}")
            adata = xener_ann.read_h5ad(str(h5ad_path))
            
            from xener.utils.logger import add_file_handler, logger as xener_logger
            log_file = outdir / "refine.log"
            add_file_handler(xener_logger, log_file, disable_console=True, overwrite=False)

            _, _, refine_result = xener_ann.refine_single_cluster(
                adata,
                gene_homolo_weight,
                cluster_key,
                cluster_id,
                celltypes,
                'refine',
                organ,
                split_method='argmax',
                markergene_method='all'
            )

            sub_cluster['refine'] = refine_result['refine']

            # 生成输出文件名: refine_{cluster}4{type_str}.zip
            # type_str 使用双下划线分隔，例如: refine_0__epidermal-cell__leaf-mesophyll.zip
            output_filename = f"refine_{cluster_id}4{type_str}.zip"
            output_file = refine_output_path / output_filename

            # 保存细分结果
            sub_cluster.to_csv(output_file)
            logger.info(f"细分结果已保存到: {output_file}")

            # 返回相对路径
            refine_output_relative = f"refine_output/{output_filename}"

            # 显式释放主进程中的大对象，避免内存滞留
            try:
                del adata
                gc.collect()
            except Exception:
                pass

            return {
                "success": True,
                "refine_output": refine_output_relative,
                "message": "细分分析完成"
            }

        except Exception as e:
            logger.error(f"细分分析失败: {e}")
            # 异常路径也需释放已加载的大对象
            if 'adata' in locals():
                try:
                    del adata
                    gc.collect()
                except Exception:
                    pass
            return {
                "success": False,
                "error": f"细分分析失败: {str(e)}"
            }

    def get_refine_results(self, label: str) -> Dict[str, Any]:
        """获取该任务的所有细分结果列表"""
        try:
            config = self._load_config(label)
            outdir = settings.get_user_data_dir() / config['outdir']
            refine_output_path = outdir / 'refine_output'

            if not refine_output_path.exists():
                return {
                    "refine_results": []
                }

            refine_results = []
            for file in refine_output_path.glob("refine_*.zip"):
                filename = file.name
                # 解析文件名: refine_{cluster}4{type_str}.zip
                # 例如: refine_0__epidermal-cell__leaf-mesophyll.zip (type_str使用双下划线分隔)
                parts = filename.replace("refine_", "").replace(".zip", "").split("4")
                if len(parts) == 2:
                    cluster_id = parts[0]
                    type_str = parts[1]

                    celltypes = type_str.split("__")  # 使用双下划线分隔
                    refine_results.append({
                        "filename": filename,
                        "cluster_id": cluster_id,
                        "celltypes": celltypes
                    })

            return {
                "refine_results": refine_results
            }

        except Exception as e:
            logger.error(f"获取细分结果列表失败: {e}")
            return {
                "success": False,
                "error": f"获取细分结果列表失败: {str(e)}",
                "refine_results": []
            }


refine_service = RefineService()
