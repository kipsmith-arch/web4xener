import { apiClient } from './client.js'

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
