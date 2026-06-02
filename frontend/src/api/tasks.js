/* eslint-disable no-restricted-imports */
import axios from 'axios'

// 使用相对路径，前端和后端同源时不需要跨域
// Dev 时通过 Vite 代理，生产时 /api 由后端/ nginx 处理
const API_BASE_URL = ''

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('xener_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  response => response,
  error => {
    if (error.response) {
      const message = error.response.data?.message || error.response.data?.detail || '请求失败'
      const err = new Error(message)
      err.response = error.response  // preserve original response for downstream error.response checks
      return Promise.reject(err)
    }
    return Promise.reject(error)
  }
)

export { apiClient }

export async function createTask(taskData) {

  const requestData = {
    label: taskData.label,
    organ: taskData.organ,
    model_species: taskData.modelSpecies,
    cluster_key: taskData.clusterKey || 'leiden',
    h5ad_temp_path: taskData.h5adTempPath,
    fasta_temp_path: taskData.fastaTempPath,
    h5ad_original_name: taskData.h5adOriginalName,
    fasta_original_name: taskData.fastaOriginalName
  }

  if (taskData.visibility) {
    requestData.visibility = taskData.visibility
  }

  const response = await apiClient.post('/api/tasks', requestData)
  return response.data
}

export async function getTaskList() {
  const response = await apiClient.get('/api/tasks')
  return response.data
}

export async function getTaskStatus(taskId) {
  const response = await apiClient.get(`/api/tasks/${taskId}/status`)
  return response.data
}

export async function deleteTask(taskId) {
  const response = await apiClient.delete(`/api/tasks/${taskId}`)
  return response.data
}

export default {
  createTask,
  getTaskList,
  getTaskStatus,
  deleteTask
}
