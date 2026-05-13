> 为已有生信算法创建web应用，包含三部分：环境启动、注释流程、细分流程。

# 算法配置文件示例

```yaml
candidate_annotation: null
cluster_key: leiden
decay_factor: 0.7
gene_name_prefix: null
is_protein_fasta: true
marker_weight_method: prod
mode: path
model_species:
- Oryza_sativa
- Triticum_aestivum
- Zea_mays
multihomolo: true
non_model_fasta: PRJNA662627/Zea_mays.fasta
non_model_h5ad: PRJNA662627/PRJNA662627.h5ad
organ: Leaf
outdir: PRJNA662627/output
threshold: null
top_num: 30
```
其中`model_species`字段与`organ`字段由用户输入。`non_model_fasta`字段与`non_model_h5ad`字段由系统保存用户上传的数据后自动生成文件路径。`outdir`字段由系统自动生成，在该配置中的所有`PRJNA662627`前缀均为用户提供的任务标签。

# 算法输出目录内容示例

以任务标签为`PRJNA662627`为例，展示算法输出目录内容。其中`output`下的内容为算法执行后自动生成保存的结果，不需要后端处理，且所有的`.zip`文件内容均为单个csv文件。

```text
├── PRJNA662627/
│   ├── data_info.yaml
│   ├── XXXX.h5ad
│   ├── XXXX.fasta
│   ├── ...
│   ├── output/
│   │   ├── xener_result.zip
│   │   ├── celltype_weight.zip
│   │   ├── ...
│   │   ├── annotation/
│   │   │   ├── cluster_0_gene2celltype.xml
│   │   │   ├── ...
│   │   ├── refine_output/
│   │   │   ├── refine_04leaf guard cell-leaf mesophyll.zip
│   │   │   ├── ...
```

## 部分文件介绍

`xener_result.zip`：算法执行后的结果文件，格式为`.csv`，包含以下列：
- UMAP_1：UMAP坐标1维
- UMAP_2：UMAP坐标2维
- seurat_clusters：簇ID(取决于配置文件中的cluster_key字段)
- xener：xener注释结果(细胞类型)

`celltype_weight.zip`：细胞类型权重文件，格式为`.csv`，包含以下列：
- cluster：簇ID(名字固定)
- celltype：细胞类型
- init_weight：细胞类型权重

`cluster_0_gene2celltype.xml`：簇0的基因注释路径，格式为`.xml`，属性内容如下：
节点属性：
- name:节点名称
- weight:节点权重
- type:节点类型(包含`celltype`, `gene`, `homolo`)
边属性：
- weight:边权重

# 初始化环境

这部分代码需要在web应用启动时执行。

```python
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
```

# 注释流程

这部分代码展示了注释流程的详细步骤，依赖于配置文件`data_info.yaml`，配置文件要求见前文`算法配置文件示例`章节。

## 初始化任务
```python
# SRP171040,3,scplants
# PRJNA662627,4,plantsrnadb
task_config = 'PRJNA662627/data_info.yaml'
with open(task_config, 'r', encoding='utf-8') as f:
    config = yaml.load(f, Loader=yaml.FullLoader)
config['status'] = 'init'
config['error_msg'] = ''

debug_params_path = 'PRJNA662627/debug_params.yaml'
if os.path.exists(debug_params_path):
    with open(debug_params_path, 'r', encoding='utf-8') as f:
        debug_params = yaml.load(f, Loader=yaml.FullLoader)
else:
    debug_params = {}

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
```

## 获取标记基因
```python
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
```

## 计算基因权重
```python
config['status'] = 'get_gene_weight'
marker_weight = config.get('marker_weight', None)
if marker_weight is not None:
    marker_weight = pd.read_csv(marker_weight)
else:
    try:
        marker_weight, debug_gw = xener_ann.get_gene_weight(marker_gene)
        debug_params['get_gene_weight'] = debug_gw
        marker_weight.to_csv(outdir / 'marker_weight.zip', index=False)
        config['marker_weight'] = str(outdir / 'marker_weight.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
with open(debug_params_path, 'w', encoding='utf-8') as f:
    yaml.dump(debug_params, f)
if config['error_msg'] != '':
    exit()
```

## 进行同源映射
```python
config['status'] = 'mapping'
gene_homolo_weight = config.get('gene_homolo_weight', None)
if gene_homolo_weight is not None:
    gene_homolo_weight = pd.read_csv(gene_homolo_weight)
else:
    try:
        xener_ann.blastp_result_path = None
        non_model_fasta = config['non_model_fasta']
        model_species = config['model_species']
        gene_homolo_weight, debug_map = xener_ann.mapping(marker_weight, non_model_fasta, model_species, outdir)
        debug_params['mapping'] = debug_map
        gene_homolo_weight.to_csv(outdir / 'gene_homolo_weight.zip', index=False)
        config['gene_homolo_weight'] = str(outdir / 'gene_homolo_weight.zip')
    except Exception as e:
        config['error_msg'] = str(e)

with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
with open(debug_params_path, 'w', encoding='utf-8') as f:
    yaml.dump(debug_params, f)
if config['error_msg'] != '':
    exit()
```

## 获取top基因
```python
config['status'] = 'get_topk_gene'
topk_markers = config.get('topk_markers', None)
if topk_markers is not None:
    topk_markers = pd.read_csv(topk_markers)
else:
    try:
        topk_markers, debug_topk = xener_ann.get_topk_gene(gene_homolo_weight)
        debug_params['get_topk_gene'] = debug_topk
        topk_markers.to_csv(outdir / 'topk_markers.zip', index=False)
        config['topk_markers'] = str(outdir / 'topk_markers.zip')
    except Exception as e:
        config['error_msg'] = str(e)
with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
with open(debug_params_path, 'w', encoding='utf-8') as f:
    yaml.dump(debug_params, f)
if config['error_msg'] != '':
    exit()
```

## 开始注释
```python
config['status'] = 'cell_annotation'
try:
    annotation_info_path = outdir / 'annotation'
    organ = config.get('organ', None)
    threshold = config.get('threshold', None)
    candidate_annotation = config.get('candidate_annotation', None)
    mode = config.get('mode', 'path')
    decay_factor = config.get('decay_factor', 0.7)
    cluster2celltype, cluster2max_initweight_celltype, celltype_weight, debug_ann = xener_ann.cell_annotation(
        topk_markers, annotation_info_path, organ)
    debug_params['cell_annotation'] = debug_ann
    celltype_weight.to_csv(outdir / 'celltype_weight.zip', index=False)
    config['celltype_weight'] = str(outdir / 'celltype_weight.zip')
except Exception as e:
    config['error_msg'] = str(e)

with open(task_config, 'w', encoding='utf-8') as f:
    yaml.dump(config, f)
with open(debug_params_path, 'w', encoding='utf-8') as f:
    yaml.dump(debug_params, f)
if config['error_msg'] != '':
    exit()
```

## 保存结果
```python
config['status'] = 'saving'
try:
    adata.obs['xener'] = adata.obs[cluster_key].map(cluster2celltype)
    umap_df = pd.DataFrame(
        adata.obsm['X_umap'], 
        columns=['UMAP_1', 'UMAP_2'],  # UMAP的两个维度
        index=adata.obs_names  # 临时使用细胞ID作为索引
    )
    umap_df = pd.concat([umap_df, adata.obs[[cluster_key, 'xener']].copy()], axis=1)
    umap_df.to_csv(outdir / 'xener_result.zip')# 必须要保留索引
    # xener_ann.write_h5ad(adata, non_model_h5ad)
    config['status'] = 'finished'
except Exception as e:
    config['error_msg'] = str(e)
with open(outdir / 'task_config.yaml', 'w') as f:
    yaml.dump(config, f)
if config['error_msg'] != '':
    exit()
```

# 细分流程

这部分代码展示了细分流程的详细步骤，依赖于配置文件`data_info.yaml`，用户额外输入`current_cluster`与`celltypes`。

```python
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
    _, _, refine_result = xener_ann.refine_single_cluster(adata, gene_homolo_weight, 
                                cluster_key, current_cluster, celltypes,
                                'refine', organ, split_method='argmax', markergene_method='all')
    sub_cluster['refine'] = refine_result['refine']
except Exception as e:
    print('ERR', e)
sub_cluster.to_csv(refine_output_path / f"refine_{current_cluster}4{type_str}.zip") # 必须保留索引
```

# web页面设计

是一个单页面应用，包含1个独立的页面(主页面)与两个弹窗

## 主页面

该页面展示历史任务的提交时间、标签、待测数据组织、参考物种与任务状态
历史记录的状态包括成功、失败、正在进行、运行超时、正在排队。
正在运行含有子状态，对应算法处理的各个步骤。
以列表的形式展示历史任务，每行表示一条任务记录，成功的任务提供一个浏览按钮，用户点击该按钮后弹出该任务的结果展示窗口。
该页面含有一个任务提交按钮，用户点击该按钮后弹出任务提交窗口接收用户输入，用户填写任务参数后点击提交。

## 任务提交窗口：

第一行收集信息包括：用户上传h5ad和fasta文件
第二行收集信息包括：待测数据所属组织(单选框，范围限制为`list(xener_ann.KG.available_organ_set)`，可选)，参考物种列表(复选框，范围限制为`list(xener_ann.blastdb.keys())`)
第二行收集信息包括：Cluster Key(文本输入)，该任务的唯一标签(文本输入)
最后用户点击提交，页面返回成功或失败(后台任务堆积)
用户在该弹窗中提交信息和数据时不需要使用鼠标滚轮，即所有的交互元素都在一个窗口范围里，不用下滑查看。

## 结果展示窗口

该窗口分为上下两个区域展示该任务的执行参数与结果、亚群信息与细分功能。
在窗口上部分展示该任务的所有参数。展示注释结果的umap(保存于`xener_result.zip`并提供下载)。
在窗口下部分，第一行展示亚群信息：用户需要先选定簇的ID(单选框，默认0，范围限制为`xener_result[cluster_key].unique()`)。用户选择完成后展示对应簇的位置(整个数据的umap中只有该簇染色,其余为灰色)；展示细胞类型权重表格(文件`celltype_weight.zip`，按照`init_weight`列递减排序)；展示细胞类型之间的关系(如`cluster_0_gene2celltype.xml`中`type`属性为`celltype`的节点，通过颜色深浅体现权重大小)；
在窗口下部分，第二行提供细分功能：用户选取两个细分候选细胞类型(纵向两个单选框且不能相同，范围限制为`celltype_weight['celltype'].unique()`)并点击生成，展示该簇细分后umap(保存于`refine_{current_cluster}4{type_str}.zip`并提供下载)。

# 系统设计
## 系统配置文件示例
```.env
XENER_CONFIG = xener/init.yaml#算法配置文件路径
MAX_TIME_LIMITS = 30# 最大运行时间限制，单位: Minutes
MAX_FILE_SIZE = 1024# 最大文件上传大小限制，单位: MB
MAX_QUEUE_LEN = 10# 最大任务队列长度，单位: 个
USER_DATA = user_data# 用户数据目录
```
## 系统功能

>管理任务队列。算法对象常驻内存。鲁棒性：任何系统报错都应该以message的形式返回。
>发生错误时引导用户，可能为(h5ad文件太大，.h5ad的var_name和.fa的基因名对不上)
>及时清理内存占用，追踪内存占用情况。
>不设置用户系统，不进行鉴权，所有任务公开访问。

根据任务的标签在`USER_DATA`中为任务创建工作区文件夹(以用户上传的标签命名)，并将用户上传的文件(h5ad和fasta)与配置文件(data_info.yaml)保存到该工作区，然后将任务添加到任务队列中。
系统发现任务队列已满(容量为`MAX_QUEUE_LEN`)时拒绝添加任务并返回相关信息。

当某任务执行时间超过`MAX_TIME_LIMITS`时强行停止该任务并更新`data_info.yaml`的`status`字段为`timeout`。

系统启动时扫描`USER_DATA`所有任务工作区的`data_info.yaml`重建任务队列：
- `status`为`finished`：成功
- `error_msg`内容长度不为0：失败
- `status`不为`finished`且`error_msg`内容长度为0：正在运行
- `status`为`timeout`：运行超时
- 未发现`data_info.yaml`的`status`字段：正在排队

系统重建任务队列后，自动执行正在运行的任务以及正在排队的任务。任何时候只有一个注释任务正在运行，轮流执行队列中的任务。

# 图谱接口设计
将知识图谱的查询方法封装为同名的API，知识图谱是`xener_ann.KG`的一系列方法，需要封装的方法如下:
```python

    def get_genecount_kg(celltype: str) -> int:
        pass

    def get_celltypecount_kg(gene: str) -> int:
        pass

    def get_gene2celltype_kg(
        homolo_nodes: list[str] = None,
        organ: str = None,
        resolution: Literal["Cell", "Tissue"] = "Cell",
        condidate_type: list[str] = None,
    ) -> tuple[list[str], list[str], "sp.csr_matrix"]:
        pass

    def get_celltype2celltype_kg(
        nodes: list[str], symmetric: bool = False, max_step: int = 1
    ) -> tuple["sp.csr_matrix", list[str]]:
        pass

    def get_species_organ_cell() -> "pd.DataFrame":
        pass
```

# 用户系统设计
> 在之前的基础上加上用户注册和登陆
不强制用户登陆，在未登录状态下使用公共账户
现有的业务逻辑不变
需要使用数据库记录

## 用户类别(公共账户，个人账户，管理员账户)
任何没有登陆状态的连接均使用公共账户
个人账户需要使用邮箱注册并校验邮箱
管理员账户由系统配置文件设置

## 管理员账户
用户以管理员账户登陆后进入系统后台页面。
后台页面暂不设计具体内容。

## 非管理员账户
非管理员用户(公共/个人账户)可执行现有的相关操作，业务逻辑没有改变。
在系统上将公共账户和个人账户视为统一类别，所有的业务逻辑通用，唯一区别便是公共账户不用登陆。

### 信息展示区别
以公共账户登陆的连接，只展示公共账户的任务列表。
以个人账户登陆的连接，展示个人任务列表和公共账户列表。
需要统一两类任务的区别，如在任务卡片使用不同的颜色并标注public/private。

### 资源管理
非管理员账户(公共/个人账户)的任务上限为10个。
若为公共账户，超过十个时自动删除最早的一个任务。
若为个人账户，需要提示用户手动删除某个已有的任务。
所有任务的有效期为1周，一周之后任务自动删除并清理该任务的资源，对于private的任务需要在过期前3天和最后一天通过邮件通知用户。
