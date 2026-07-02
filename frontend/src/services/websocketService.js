import { apiClient } from '@/api/tasks'

const MAX_RECONNECT_ATTEMPTS = 3
const POLLING_INTERVAL = 5000 // 5秒

class WebSocketService {
  constructor() {
    this.ws = null
    this.taskId = null
    this.reconnectAttempts = 0
    this.isPolling = false
    this.pollingTimer = null
    this.reconnectTimer = null
    this.onMessage = null
    this.onStatusChange = null
    // 防止 disconnect 后 onclose 触发重连
    this._intentionalClose = false
    // 鉴权握手状态：onopen 后立即发 {action:"auth", token}，等 ack 后再发 subscribe
    this._authAcked = false
  }

  _getToken() {
    try {
      return localStorage.getItem('xener_token') || ''
    } catch {
      return ''
    }
  }

  subscribe(taskId, onMessage, onStatusChange) {
    // 清理现有连接和订阅，防止泄漏
    this._intentionalClose = true
    this.stopPolling()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      try {
        this.send({ action: 'unsubscribe', task_id: this.taskId })
        this.ws.close()
      } catch (e) {
        // ignore
      }
      this.ws = null
    }
    // 重置意图关闭标志，开始新的订阅
    this._intentionalClose = false
    this._authAcked = false
    this.taskId = taskId
    this.onMessage = onMessage
    this.onStatusChange = onStatusChange
    this.reconnectAttempts = 0
    this.connect()
  }

  connect() {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const host = window.location.host
      const wsUrl = `${protocol}//${host}/ws/status`

      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        console.log('WebSocket connected')
        this.reconnectAttempts = 0
        // 鉴权握手：服务端会回 {type:"auth_result", success:...}
        this.send({ action: 'auth', token: this._getToken() })
      }

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)

          if (data.type === 'auth_result') {
            if (!data.success) {
              console.warn('WebSocket auth failed')
              this._intentionalClose = true
              this.ws.close()
              this.startPolling()
              return
            }
            this._authAcked = true
            this.send({ action: 'subscribe', task_id: this.taskId })
            return
          }

          if (data.type === 'error') {
            console.warn('WebSocket error from server:', data.detail)
            return
          }

          if (this.onMessage) {
            this.onMessage(data)
          }
          if (this.onStatusChange) {
            this.onStatusChange(data)
          }
          if (['finished', 'failed', 'timeout', 'cancelled'].includes(data.status)) {
            this.disconnect()
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e)
        }
      }

      this.ws.onclose = () => {
        console.log('WebSocket closed')
        this._authAcked = false
        if (!this._intentionalClose) {
          this.handleDisconnect()
        }
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        this.handleDisconnect()
      }
    } catch (e) {
      console.error('Failed to create WebSocket:', e)
      this.handleDisconnect()
    }
  }

  handleDisconnect() {
    if (this._intentionalClose) return
    if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts++
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`)
      this.reconnectTimer = setTimeout(() => this.connect(), 1000 * this.reconnectAttempts)
    } else {
      console.log('Max reconnect attempts reached, falling back to polling')
      this.startPolling()
    }
  }

  startPolling() {
    if (this.isPolling) return
    this.isPolling = true
    this.poll()
  }

  async poll() {
    if (!this.isPolling || !this.taskId) return

    try {
      const response = await apiClient.get(`/api/tasks/${this.taskId}/status`)
      const data = response.data

      if (this.onStatusChange) {
        this.onStatusChange(data)
      }

      if (['finished', 'failed', 'timeout', 'cancelled'].includes(data.status)) {
        this.stopPolling()
        return
      }
    } catch (e) {
      console.error('Polling error:', e)
    }

    this.pollingTimer = setTimeout(() => this.poll(), POLLING_INTERVAL)
  }

  stopPolling() {
    this.isPolling = false
    if (this.pollingTimer) {
      clearTimeout(this.pollingTimer)
      this.pollingTimer = null
    }
  }

  disconnect() {
    this._intentionalClose = true
    this.stopPolling()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      try {
        this.send({ action: 'unsubscribe', task_id: this.taskId })
        this.ws.close()
      } catch (e) {
        console.error('Error closing WebSocket:', e)
      }
      this.ws = null
    }
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }
}

export const websocketService = new WebSocketService()
