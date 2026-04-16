import axios from 'axios'

const BASE_URL = '/api'

/**
 * 获取任务的簇列表
 * @param {string} taskId - 任务ID
 * @returns {Promise<{clusters: number[], cluster_key: string}>}
 */
export async function getClusters(taskId) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/clusters`)
  return response.data
}

/**
 * 获取细胞的细胞类型列表
 * @param {string} taskId - 任务ID
 * @returns {Promise<{celltypes: string[]}>}
 */
export async function getCelltypes(taskId) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/celltypes`)
  return response.data
}

/**
 * 获取指定簇的细胞类型权重
 * @param {string} taskId - 任务ID
 * @param {number} cluster - 簇ID
 * @returns {Promise<{weights: Array<{celltype: string, init_weight: number, cluster_count: number}>}>}
 */
export async function getCelltypeWeight(taskId, cluster) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/celltype-weight`, {
    params: { cluster }
  })
  return response.data
}

/**
 * 获取指定簇的基因-细胞类型关系图XML
 * @param {string} taskId - 任务ID
 * @param {number} cluster - 簇ID
 * @returns {Promise<string>} XML内容
 */
export async function getGeneGraph(taskId, cluster) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/gene-graph`, {
    params: { cluster },
    headers: {
      'Accept': 'application/xml'
    }
  })
  return response.data
}

/**
 * 获取UMAP数据
 * @param {string} taskId - 任务ID
 * @returns {Promise<{umap: {UMAP_1: number[], UMAP_2: number[]}, clusters: number[], celltypes: string[], cluster_key: string}>}
 */
export async function getUmapData(taskId) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/umap`)
  return response.data
}

/**
 * 执行细分分析
 * @param {string} taskId - 任务ID
 * @param {number} clusterId - 簇ID
 * @param {string} celltype1 - 第一个候选细胞类型
 * @param {string} celltype2 - 第二个候选细胞类型
 * @returns {Promise<{success: boolean, refine_output?: string, error?: string}>}
 */
export async function refineCluster(taskId, clusterId, celltype1, celltype2) {
  const response = await axios.post(`${BASE_URL}/tasks/${taskId}/refine`, {
    cluster_id: clusterId,
    celltype1: celltype1,
    celltype2: celltype2
  })
  return response.data
}

/**
 * 获取细分结果列表
 * @param {string} taskId - 任务ID
 * @returns {Promise<{refine_results: Array<{filename: string, cluster_id: number, celltypes: string[]}>}>}
 */
export async function getRefineList(taskId) {
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/refine-list`)
  return response.data
}

/**
 * 获取细分结果的UMAP数据
 * @param {string} taskId - 任务ID
 * @param {number} clusterId - 簇ID
 * @param {string} celltype1 - 第一个候选细胞类型
 * @param {string} celltype2 - 第二个候选细胞类型
 * @returns {Promise<{umap: {UMAP_1: number[], UMAP_2: number[]}, celltypes: string[], cluster: number}>}
 */
export async function getRefineUmapData(taskId, clusterId, celltype1, celltype2) {
  const celltypes = [celltype1, celltype2].sort((a, b) => a.localeCompare(b))  // 按字母排序
  const typeStr = celltypes.join('__')  // 使用双下划线分隔
  const response = await axios.get(`${BASE_URL}/tasks/${taskId}/result/refine-umap`, {
    params: {
      cluster_id: clusterId,
      type_str: typeStr
    }
  })
  return response.data
}
