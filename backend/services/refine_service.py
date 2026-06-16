import gc
import logging
import os
import threading
from pathlib import Path
from typing import Dict, Any, List
import pandas as pd
import networkx as nx

from backend.core.config import settings

logger = logging.getLogger(__name__)


class RefineService:
    def __init__(self):
        self._xener_engine = None
        self._task_locks: Dict[str, threading.Lock] = {}
        self._lock_init = threading.Lock()

    def _lock_for(self, label: str) -> threading.Lock:
        """获取/创建任务级锁，防止并发保存导致数据竞争"""
        with self._lock_init:
            if label not in self._task_locks:
                self._task_locks[label] = threading.Lock()
            return self._task_locks[label]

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
            
            outdir = settings.get_user_data_dir() / config['outdir']
            self._validate_path(outdir, settings.get_user_data_dir(), 'outdir')

            gene_homolo_weight_path = outdir / 'gene_homolo_weight.zip'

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

            # 注入 cluster_key 列到 adata.obs (方法2修复)
            # 根因: 用户未填 cluster_key 时, 主注释流程在内存里 sc.tl.leiden(adata) 现算聚类,
            #   仅写入 xener_result.zip, 未回写源 h5ad (design.md:267 write_h5ad 被注释)。
            #   细分流程重新 read_h5ad 源文件 → obs 无 cluster_key 列 →
            #   下游 xener.refine_single_cluster (core.py:853 `adata.obs[cluster_key]`) → KeyError。
            # 修复: 以 xener_result.zip 的 cluster_key 列为权威来源 (UI 选簇依据, design.md:342),
            #   按 obs_names (细胞ID) 对齐注入 adata.obs[cluster_key], 保证下游口径与用户所选簇一致。
            if cluster_key not in umap_df.columns:
                raise KeyError(
                    f"xener_result.zip 缺少 cluster_key 列 '{cluster_key}', 无法注入细分所需的簇标签"
                )
            cluster_series = umap_df[cluster_key].reindex(adata.obs_names)
            missing = int(cluster_series.isna().sum())
            if missing > 0:
                raise ValueError(
                    f"{missing}/{adata.n_obs} 个细胞在 xener_result.zip 中无 '{cluster_key}' 标签 "
                    f"(细胞ID与 h5ad obs_names 对不上), 无法对齐注入"
                )
            adata.obs[cluster_key] = cluster_series.values

            from xener.utils.logger import add_file_handler, logger as xener_logger
            log_file = outdir / "refine.log"
            add_file_handler(xener_logger, log_file, disable_console=True, overwrite=False)

            _, _, refine_result, gene2celltype_g = xener_ann.refine_single_cluster(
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
            nx.write_gexf(gene2celltype_g, refine_output_path / f"refine_{cluster_id}4{type_str}.xml")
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


    def save_refine_to_global(self, label: str, cluster_id: str, type_str: str) -> dict:
        """
        将细分结果写回全局注释 (xener_result.zip + celltype_weight.zip)

        流程:
        1. 从 refine_output 读取 refine_{cluster}4{type_str}.zip
        2. 验证 refine CSV 包含 UMAP_1, UMAP_2, refine 列
        3. 读取 xener_result.zip（全局注释 UMAP 数据）
        4. 以 UMAP_1、UMAP_2 坐标为连接键，匹配 refine 结果中的细胞
        5. 更新匹配细胞的 xener 列 = refine 结果中的 refine 列
        6. 写回 xener_result.zip（临时文件 + 原子重命名）
        7. 更新 celltype_weight.zip（移除旧 celltype 行，新增细分产出的 celltype 行）
        8. 返回更新后的 UMAP 数据
        """
        try:
            config = self._load_config(label)
            outdir = settings.get_user_data_dir() / config['outdir']
            cluster_key = config.get('cluster_key', 'leiden')

            # 任务级锁防止并发保存导致数据竞争 (P1)
            lock = self._lock_for(label)
            with lock:
                # 1. 读取 refine CSV
                refine_filename = f"refine_{cluster_id}4{type_str}.zip"
                refine_file = outdir / 'refine_output' / refine_filename
                self._validate_path(refine_file, settings.get_user_data_dir(), 'refine_file')

                if not refine_file.exists():
                    raise FileNotFoundError(f"Refine result file does not exist: {refine_file}")

                refine_df = pd.read_csv(refine_file)

                # 2. 验证 refine CSV 包含必要列
                required_cols = ['UMAP_1', 'UMAP_2', 'refine']
                missing_cols = [c for c in required_cols if c not in refine_df.columns]
                if missing_cols:
                    raise ValueError(
                        f"Refine result file missing required columns: {', '.join(missing_cols)}"
                    )

                # 3. 读取 xener_result.zip（无 index 列，使用默认整数索引）
                xener_result_path = outdir / 'xener_result.zip'
                if not xener_result_path.exists():
                    raise FileNotFoundError(f"Global annotation file does not exist: {xener_result_path}")

                xener_df = pd.read_csv(xener_result_path)

                # 4. 以 UMAP_1、UMAP_2 坐标为匹配键，merge 确定匹配行索引
                #    不依赖 CSV 文件的 index，兼容不同写入方式
                merge_keys = ['UMAP_1', 'UMAP_2']
                if not all(k in refine_df.columns for k in merge_keys):
                    raise ValueError(f"Refine result file missing UMAP coordinate columns")
                if not all(k in xener_df.columns for k in merge_keys):
                    raise ValueError(f"xener_result.zip missing UMAP coordinate columns")

                # 使用 merge 找到匹配行，只保留 refine 中的坐标
                merged = refine_df[merge_keys + ['refine']].merge(
                    xener_df[merge_keys],
                    on=merge_keys,
                    how='inner'
                )
                if merged.empty:
                    raise ValueError(
                        "No matching cells found between refine result and global annotation"
                    )

                # 构建 (UMAP_1, UMAP_2) → refine 值的映射
                # P2: 四舍五入到 6 位小数，避免不同写入精度导致的静默匹配失败
                _ROUND_DIGITS = 6
                refine_df['UMAP_1_r'] = refine_df['UMAP_1'].round(_ROUND_DIGITS)
                refine_df['UMAP_2_r'] = refine_df['UMAP_2'].round(_ROUND_DIGITS)
                xener_df['UMAP_1_r'] = xener_df['UMAP_1'].round(_ROUND_DIGITS)
                xener_df['UMAP_2_r'] = xener_df['UMAP_2'].round(_ROUND_DIGITS)

                refine_map = dict(zip(
                    zip(refine_df['UMAP_1_r'], refine_df['UMAP_2_r']),
                    refine_df['refine']
                ))

                # 更新 xener 列：对 xener_df 中坐标匹配的行设置 refine 值
                matches = 0
                for idx, row in xener_df.iterrows():
                    key = (row['UMAP_1_r'], row['UMAP_2_r'])
                    if key in refine_map:
                        xener_df.at[idx, 'xener'] = refine_map[key]
                        matches += 1

                if matches == 0:
                    raise ValueError("No matching cells found between refine result and global annotation")

                # 清理临时辅助列
                for col in ['UMAP_1_r', 'UMAP_2_r']:
                    xener_df.drop(columns=[col], inplace=True)

                # 5. 写回 xener_result.zip（临时文件 + 原子重命名）
                tmp_path = xener_result_path.with_suffix('.tmp.zip')
                try:
                    xener_df.to_csv(tmp_path, index=False)
                    os.replace(str(tmp_path), str(xener_result_path))
                except Exception:
                    if tmp_path.exists():
                        tmp_path.unlink()
                    raise

                # 6. 更新 celltype_weight.zip
                #    P3: 权重建在 xener 成功保存前完成，若失败则不提交主文件的变更
                celltype_weight_path = outdir / 'celltype_weight.zip'
                if celltype_weight_path.exists():
                    try:
                        weight_df = pd.read_csv(celltype_weight_path)

                        # P8: 统一用 int 转换避免 float64→"0.0" 问题
                        weight_cluster_col = 'cluster'
                        if weight_df[weight_cluster_col].dtype.kind in ('f',):
                            weight_df[weight_cluster_col] = weight_df[weight_cluster_col].astype(int)
                        weight_df = weight_df[weight_df[weight_cluster_col].astype(str) != str(cluster_id)]

                        # 基于更新后的 xener 列计算新 celltype 权重
                        cluster_cells = xener_df[xener_df[cluster_key].astype(str) == str(cluster_id)]
                        if not cluster_cells.empty:
                            new_celltypes = cluster_cells['xener'].value_counts()
                            total = len(cluster_cells)
                            new_rows = pd.DataFrame({
                                'cluster': str(cluster_id),
                                'celltype': new_celltypes.index,
                                'init_weight': (new_celltypes.values / total).round(4),
                            })
                            weight_df = pd.concat([weight_df, new_rows], ignore_index=True)

                        # 写回 celltype_weight.zip
                        tmp_weight = celltype_weight_path.with_suffix('.tmp.zip')
                        try:
                            weight_df.to_csv(tmp_weight, index=False)
                            os.replace(str(tmp_weight), str(celltype_weight_path))
                        except Exception:
                            if tmp_weight.exists():
                                tmp_weight.unlink()
                            raise

                    except (FileNotFoundError, pd.errors.EmptyDataError) as e:
                        logger.warning(f"celltype_weight.zip missing or empty, skipping update: {e}")
                    except Exception as e:
                        logger.warning(f"Failed to update celltype_weight.zip: {e}")

                # 7. 返回更新后的 UMAP 数据（用于前端刷新）
                updated_umap = {
                    'UMAP_1': xener_df['UMAP_1'].tolist(),
                    'UMAP_2': xener_df['UMAP_2'].tolist(),
                }
                if cluster_key in xener_df.columns:
                    updated_umap['clusters'] = xener_df[cluster_key].tolist()
                updated_umap['celltypes'] = xener_df['xener'].tolist()

                logger.info(
                    f"Save refine to global: cluster={cluster_id}, type_str={type_str}, "
                    f"updated {matches} cells"
                )

                return {
                    "success": True,
                    "message": "细分结果已保存至全局注释",
                    "updated_cluster": cluster_id,
                    "umap": updated_umap,
                }

        except FileNotFoundError:
            raise
        except ValueError:
            raise
        except Exception as e:
            logger.error(f"Save refine to global failed: {e}")
            return {
                "success": False,
                "error": f"保存细分结果失败: {str(e)}"
            }


refine_service = RefineService()
