# %% [markdown]
# # 初始化环境

# %%
import os
import sys
import yaml
from pathlib import Path
import pandas as pd
from dotenv import load_dotenv
import scanpy as sc
load_dotenv()
sys.path.append(os.getenv('XENER_PATH'))
xener_config = os.getenv('XENER_CONFIG')
from xener import Xener
from xener.utils.logger import add_file_handler, logger
xener_ann = Xener.init_from_yaml(xener_config)

# %% [markdown]
# # 注释流程

# %% [markdown]
# ## 初始化任务

# %%
# SRP171040,3,scplants
# PRJNA662627,4,plantsrnadb
task_config = 'PRJNA662627/data_info.yaml'
with open(task_config, 'r', encoding='utf-8') as f:
    config = yaml.load(f, Loader=yaml.FullLoader)
config['status'] = 'init'
config['error_msg'] = ''

non_model_h5ad = config.get('non_model_h5ad', None)
try:
    outdir = Path(config['outdir'])
    outdir.mkdir(exist_ok=True)
    log_file = outdir / 'xener.log'
    add_file_handler(logger, log_file, disable_console=True, overwrite=True)
    adata = xener_ann.read_h5ad(non_model_h5ad)
    if 'X_pca' not in adata.obsm.keys():
        print('计算PCA')
        sc.pp.pca(adata)
    if 'connectivities' not in adata.obsp.keys():
        print('计算neighbors')
        sc.pp.neighbors(adata)
    if config.get('cluster_key', None) is None:
        sc.tl.leiden(adata, flavor="igraph", n_iterations=-1)
        config['cluster_key'] = 'leiden'
        cluster_key = config['cluster_key']
    if 'X_umap' not in adata.obsm or adata.obsm['X_umap'].shape[1] != 2:
        sc.tl.umap(adata)

    cluster_key = config['cluster_key']
except Exception as e:
    config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 获取标记基因

# %%
config['status'] = 'get_markers'
marker_gene = config.get('marker_gene', None)
if marker_gene is not None:
    marker_gene = pd.read_csv(marker_gene)
else:
    try:
        marker_gene = xener_ann.get_markers(adata, cluster_key)
        marker_gene.to_csv(outdir / 'markers.zip', index=False)
        config['marker_gene'] = str(outdir / 'markers.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 计算基因权重

# %%
config['status'] = 'get_gene_weight'
marker_weight = config.get('marker_weight', None)
if marker_weight is not None:
    marker_weight = pd.read_csv(marker_weight)
else:
    try:
        method = config.get('marker_weight_method', 'prod')
        marker_weight = xener_ann.get_gene_weight(marker_gene, method)
        marker_weight.to_csv(outdir / 'marker_weight.zip', index=False)
        config['marker_weight'] = str(outdir / 'marker_weight.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 进行同源映射

# %%
config['status'] = 'mapping'
gene_homolo_weight = config.get('gene_homolo_weight', None)
if gene_homolo_weight is not None:
    gene_homolo_weight = pd.read_csv(gene_homolo_weight)
else:
    try:
        xener_ann.blastp_result_path = None
        non_model_fasta = config['non_model_fasta']
        model_species = config['model_species']
        gene_homolo_weight = xener_ann.mapping(marker_weight, non_model_fasta, model_species, outdir)
        gene_homolo_weight.to_csv(outdir / 'gene_homolo_weight.zip', index=False)
        config['gene_homolo_weight'] = str(outdir / 'gene_homolo_weight.zip')
    except Exception as e:
        config['error_msg'] = str(e)

with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 获取top基因

# %%
config['status'] = 'get_topk_gene'
topk_markers = config.get('topk_markers', None)
if topk_markers is not None:
    topk_markers = pd.read_csv(topk_markers)
else:
    try:
        k = config.get('top_num', 40)
        multihomolo = config.get('multihomolo', True)
        topk_markers = xener_ann.get_topk_gene(gene_homolo_weight, k, multihomolo)
        topk_markers.to_csv(outdir / 'topk_markers.zip', index=False)
        config['topk_markers'] = str(outdir / 'topk_markers.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 开始注释

# %%
config['status'] = 'cell_annotation'
try:
    annotation_info_path = outdir / 'annotation'
    organ = config.get('organ', None)
    threshold = config.get('threshold', None)
    candidate_annotation = config.get('candidate_annotation', None)
    mode = config.get('mode', 'path')
    decay_factor = config.get('decay_factor', 0.7)
    cluster2celltype, cluster2max_initweight_celltype, celltype_weight, cluster_celltype_ann, homolo2celltype = xener_ann.cell_annotation(
        topk_markers, annotation_info_path, organ, 
        threshold, candidate_annotation, save=False, 
        mode=mode, decay_factor=decay_factor)
    celltype_weight.to_csv(outdir / 'celltype_weight.zip', index=False)
    homolo2celltype.to_csv(outdir / 'homolo2celltype.zip', index=False)
    config['celltype_weight'] = str(outdir / 'celltype_weight.zip')
    config['homolo2celltype'] = str(outdir / 'homolo2celltype.zip')
except Exception as e:
    config['error_msg'] = str(e)

with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# ## 保存结果

# %%
config['status'] = 'saving'
try:
    adata.obs['xener'] = adata.obs[cluster_key].map(cluster2celltype)
    umap_df = pd.DataFrame(
        adata.obsm['X_umap'], 
        columns=['UMAP_1', 'UMAP_2'],  # UMAP的两个维度
        index=adata.obs_names  # 临时使用细胞ID作为索引
    )
    umap_df = pd.concat([umap_df, adata.obs[[cluster_key, 'xener']].copy()], axis=1)
    umap_df.to_csv(outdir / 'xener_result.zip')
    # xener_ann.write_h5ad(adata, non_model_h5ad)
    config['status'] = 'finished'
except Exception as e:
    config['error_msg'] = str(e)
with open(outdir / 'task_config.yaml', 'w') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()

# %% [markdown]
# # 细分流程

# %%
task_config = 'PRJNA662627/data_info.yaml'
current_cluster = 4
celltypes = ['leaf mesophyll','leaf guard cell']


with open(task_config, 'r', encoding='utf-8') as f:
    config = yaml.load(f, Loader=yaml.FullLoader)
non_model_h5ad = config.get('non_model_h5ad', None)
adata = sc.read_h5ad(non_model_h5ad)

outdir = Path(config['outdir'])
umap_df = pd.read_csv(outdir / 'xener_result.zip', index_col=0)
refine_output_path = outdir / 'refine_output'
refine_output_path.mkdir(parents=True, exist_ok=True)
log_file = outdir / 'xener.log'
add_file_handler(logger, log_file, disable_console=True)
gene_homolo_weight_path = config['gene_homolo_weight']
gene_homolo_weight = pd.read_csv(gene_homolo_weight_path)

cluster_key = config['cluster_key']

organ = config['organ']

type_str = '-'.join(sorted(celltypes))
sub_cluster = umap_df[umap_df[cluster_key]==current_cluster].copy()
print('sub_cluster.shape', sub_cluster.shape)
try:
    celltype_geneCount_gene, _ = xener_ann.refine_single_cluster(adata, gene_homolo_weight, 
                                cluster_key, current_cluster, celltypes,#[yello_celltype, blue_celltype],
                                'refine', organ, split_method='argmax', markergene_method='all')#, moranI_threshold=-2)
    sub_cluster['refine'] = adata.obs['refine']
except Exception as e:
    print('ERR', e)
sub_cluster.to_csv(refine_output_path / f"refine_{current_cluster}4{type_str}.zip", index=False)


