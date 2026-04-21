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

/**
 * 检查细分结果文件是否存在（不触发计算）
 * @param {string} taskId - 任务ID
 * @param {number} clusterId - 簇ID
 * @param {string} celltype1 - 第一个细胞类型
 * @param {string} celltype2 - 第二个细胞类型
 * @returns {Promise<boolean>} 文件是否存在
 */
export async function checkRefineResultExists(taskId, clusterId, celltype1, celltype2) {
  const celltypes = [celltype1, celltype2].sort((a, b) => a.localeCompare(b))
  const typeStr = celltypes.join('__')
  try {
    await axios.get(`${BASE_URL}/tasks/${taskId}/result/refine-umap`, {
      params: {
        cluster_id: clusterId,
        type_str: typeStr,
        check_only: true
      }
    })
    return true
  } catch (error) {
    if (error.response?.status === 404) {
      return false
    }
    throw error
  }
}

// ============ 文件下载函数 ============

/**
 * 下载 xener_result.zip 主结果文件
 * @param {string} taskId - 任务ID (label)
 * @returns {Promise<void>}
 */
export async function downloadXenerResult(taskId) {
  const response = await axios.get(
    `${BASE_URL}/tasks/${taskId}/download/xener-result`,
    { responseType: 'blob', validateStatus: () => true }
  )
  if (!response.status.toString().startsWith('2')) {
    const message = response.data?.detail || `服务器错误 (${response.status})`
    throw Object.assign(new Error(message), { response })
  }
  const blob = response.data
  if (!blob || blob.size === 0) {
    throw Object.assign(new Error('文件为空'), { response })
  }
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `${taskId}_xener_result.zip`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

/**
 * 下载 celltype_weight.zip 细胞类型权重文件
 * @param {string} taskId - 任务ID (label)
 * @returns {Promise<void>}
 */
export async function downloadCelltypeWeight(taskId) {
  const response = await axios.get(
    `${BASE_URL}/tasks/${taskId}/download/celltype-weight`,
    { responseType: 'blob', validateStatus: () => true }
  )
  if (!response.status.toString().startsWith('2')) {
    const message = response.data?.detail || `服务器错误 (${response.status})`
    throw Object.assign(new Error(message), { response })
  }
  const blob = response.data
  if (!blob || blob.size === 0) {
    throw Object.assign(new Error('文件为空'), { response })
  }
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `${taskId}_celltype_weight.zip`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

/**
 * 下载基因-细胞类型关系图 XML
 * @param {string} taskId - 任务ID (label)
 * @param {number} clusterId - 簇ID
 * @returns {Promise<void>}
 */
export async function downloadGeneGraph(taskId, clusterId) {
  const response = await axios.get(
    `${BASE_URL}/tasks/${taskId}/download/gene-graph/${clusterId}`,
    { responseType: 'blob', validateStatus: () => true }
  )
  if (!response.status.toString().startsWith('2')) {
    const message = response.data?.detail || `服务器错误 (${response.status})`
    throw Object.assign(new Error(message), { response })
  }
  const blob = response.data
  if (!blob || blob.size === 0) {
    throw Object.assign(new Error('文件为空'), { response })
  }
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `cluster_${clusterId}_gene2celltype.xml`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

/**
 * 下载细分结果文件
 * @param {string} taskId - 任务ID (label)
 * @param {number} clusterId - 簇ID
 * @param {string} typeStr - 类型字符串 (用于构建文件名)
 * @returns {Promise<void>}
 */
export async function downloadRefineResult(taskId, clusterId, typeStr) {
  // 验证输入参数，防止构造畸形文件名
  if (clusterId == null || typeof clusterId !== 'number' || clusterId < 0 || !Number.isInteger(clusterId)) {
    throw Object.assign(new Error('无效的簇ID'), { response: null })
  }
  if (!typeStr || typeof typeStr !== 'string') {
    throw Object.assign(new Error('无效的细胞类型字符串'), { response: null })
  }
  const filename = `refine_${clusterId}4${typeStr}.zip`
  const response = await axios.get(
    `${BASE_URL}/tasks/${taskId}/download/refine-result`,
    {
      params: { filename: encodeURIComponent(filename) },
      responseType: 'blob',
      validateStatus: () => true
    }
  )
  if (!response.status.toString().startsWith('2')) {
    const message = response.data?.detail || `服务器错误 (${response.status})`
    throw Object.assign(new Error(message), { response })
  }
  const blob = response.data
  if (!blob || blob.size === 0) {
    throw Object.assign(new Error('文件为空'), { response })
  }
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}
