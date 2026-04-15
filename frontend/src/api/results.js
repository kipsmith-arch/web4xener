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
