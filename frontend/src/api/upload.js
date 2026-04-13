import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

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

export async function uploadFile(file, fileType, onProgress) {
  if (!fileType || !ALLOWED_FILE_TYPES.includes(fileType)) {
    return Promise.reject(new Error('无效的文件类型'))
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
  uploadFiles
}
