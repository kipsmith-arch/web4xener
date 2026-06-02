/* eslint-disable no-restricted-imports */
import axios from 'axios'

// 使用相对路径，前端和后端同源时不需要跨域
// Dev 时通过 Vite 代理，生产时 /api 由后端/ nginx 处理
const API_BASE_URL = ''

const uploadClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 600000,
  headers: {
    'Content-Type': 'multipart/form-data'
  }
})

uploadClient.interceptors.response.use(
  response => response,
  error => {
    if (error.response) {
      const message = error.response.data?.detail || error.response.data?.message || '上传失败'
      return Promise.reject(new Error(message))
    }
    return Promise.reject(error)
  }
)

const ALLOWED_FILE_TYPES = ['h5ad', 'fasta', 'fa']

const CHUNK_SIZE = 5 * 1024 * 1024
const CHUNK_THRESHOLD = 100 * 1024 * 1024
const MAX_RETRIES = 3
const RETRY_DELAY = 1000

export function shouldUseChunkUpload(fileSize) {
  return fileSize > CHUNK_THRESHOLD
}

export function calculateTotalChunks(fileSize) {
  return Math.ceil(fileSize / CHUNK_SIZE)
}

export async function uploadFile(file, fileType, onProgress) {
  if (!fileType || !ALLOWED_FILE_TYPES.includes(fileType)) {
    return Promise.reject(new Error('无效的文件类型'))
  }

  if (shouldUseChunkUpload(file.size)) {
    return uploadFileChunked(file, fileType, onProgress)
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('file_type', fileType)

  const response = await uploadClient.post('/api/upload', formData, {
    onUploadProgress: (progressEvent) => {
      if (progressEvent.total && onProgress) {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        onProgress(percentCompleted)
      }
    }
  })

  return response.data
}

export async function uploadFileChunked(file, fileType, onProgress) {
  const uploadId = generateUploadId()
  const totalChunks = calculateTotalChunks(file.size)
  const filename = file.name

  const uploadedChunks = await queryUploadStatus(uploadId, totalChunks)
  const startIndex = uploadedChunks.length > 0 ? Math.max(...uploadedChunks) + 1 : 0

  for (let i = startIndex; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE
    const end = Math.min(start + CHUNK_SIZE, file.size)
    const chunk = file.slice(start, end)

    const formData = new FormData()
    formData.append('upload_id', uploadId)
    formData.append('chunk_index', i)
    formData.append('total_chunks', totalChunks)
    formData.append('filename', filename)
    formData.append('chunk', chunk)

    await uploadWithRetry(formData, i, totalChunks, onProgress)
  }

  const mergeFormData = new FormData()
  mergeFormData.append('upload_id', uploadId)
  mergeFormData.append('filename', filename)
  mergeFormData.append('total_chunks', totalChunks)

  const response = await uploadClient.post('/api/upload/merge', mergeFormData)

  if (onProgress) {
    onProgress(100)
  }

  return response.data
}

async function uploadWithRetry(formData, chunkIndex, totalChunks, onProgress) {
  let lastError = null
  for (let retry = 0; retry <= MAX_RETRIES; retry++) {
    try {
      await uploadClient.post('/api/upload/chunk', formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && onProgress) {
            const chunkProgress = (progressEvent.loaded / progressEvent.total) * 100
            const totalProgress = ((chunkIndex + chunkProgress / 100) / totalChunks) * 100
            onProgress(Math.round(totalProgress))
          }
        }
      })
      return
    } catch (error) {
      lastError = error
      if (retry < MAX_RETRIES) {
        await sleep(RETRY_DELAY * (retry + 1))
      }
    }
  }
  throw lastError
}

export async function queryUploadStatus(uploadId, totalChunks) {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/upload/status`, {
      params: {
        upload_id: uploadId,
        total_chunks: totalChunks
      }
    })
    return response.data.data.uploaded_chunks || []
  } catch (error) {
    console.error('Failed to query upload status:', error)
    return []
  }
}

function generateUploadId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function uploadFiles(files, onProgress) {
  const uploadPromises = files.map((file, index) => {
    return uploadFile(file.raw, file.fileType, (progress) => {
      if (onProgress) {
        const totalProgress = ((index + progress / 100) / files.length) * 100
        onProgress(Math.round(totalProgress))
      }
    })
  })

  return Promise.all(uploadPromises)
}

export default {
  uploadFile,
  uploadFiles,
  uploadFileChunked,
  queryUploadStatus,
  shouldUseChunkUpload,
  calculateTotalChunks
}
