import axios from 'axios'

const BASE_URL = '/api'

export async function sendCode(email) {
  const response = await axios.post(`${BASE_URL}/auth/send-code`, { email })
  return response.data
}

export async function login(email, code) {
  const response = await axios.post(`${BASE_URL}/auth/login`, { email, code })
  return response.data
}

export async function logout() {
  const response = await axios.post(`${BASE_URL}/auth/logout`)
  return response.data
}

export async function getMe() {
  const response = await axios.get(`${BASE_URL}/auth/me`)
  return response.data
}
