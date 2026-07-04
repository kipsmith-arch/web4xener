import { apiClient } from './client.js'

export async function getConfigOptions() {
  const response = await apiClient.get('/api/config/options')
  return response.data
}

export async function validateLabel(label) {
  const response = await apiClient.post('/api/config/validate-label', { label })
  return response.data
}
