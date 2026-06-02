/* eslint-disable no-restricted-imports */
import axios from 'axios'

export async function getConfigOptions() {
  const response = await axios.get('/api/config/options')
  return response.data
}

export async function validateLabel(label) {
  const response = await axios.post('/api/config/validate-label', { label })
  return response.data
}
