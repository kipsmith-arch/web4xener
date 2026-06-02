/* eslint-disable no-restricted-imports */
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

export async function getMe() {
  const token = localStorage.getItem('xener_token')
  const response = await axios.get(`${BASE_URL}/auth/me`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  return response.data
}

export async function logout() {
  const token = localStorage.getItem('xener_token')
  const response = await axios.post(`${BASE_URL}/auth/logout`, {}, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  return response.data
}
