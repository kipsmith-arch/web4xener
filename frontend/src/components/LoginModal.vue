<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="visible"
        ref="overlayRef"
        class="login-overlay"
        data-testid="login-overlay"
        tabindex="-1"
        @click.self="handleClose"
        @keydown.escape="handleClose"
      >
        <div
          class="login-modal"
          role="dialog"
          aria-modal="true"
        >
          <button
            class="modal-close"
            :aria-label="t('login.closeAria')"
            @click="handleClose"
          >
            &times;
          </button>

          <!-- 步骤一：邮箱输入 -->
          <div
            v-if="step === 1"
            class="modal-body"
          >
            <h2 class="modal-title">
              {{ t('login.title') }}
            </h2>
            <p class="modal-subtitle">
              {{ t('login.subtitle') }}
            </p>

            <div class="form-group">
              <label class="form-label">{{ t('login.emailLabel') }}</label>
              <input
                ref="emailInputRef"
                v-model="email"
                type="email"
                class="email-input"
                placeholder="user@example.com"
                data-testid="email-input"
                :disabled="loading"
                @keydown.enter="handleSendCode"
              >
              <p
                v-if="error"
                class="error-text"
                data-testid="email-error"
              >
                {{ error }}
              </p>
            </div>

            <button
              class="btn-primary"
              data-testid="send-code-btn"
              :disabled="loading || !email.trim()"
              @click="handleSendCode"
            >
              <span
                v-if="loading"
                class="btn-loading"
              />
              {{ loading ? t('login.sending') : t('login.sendCode') }}
            </button>
          </div>

          <!-- 步骤二：验证码输入 -->
          <div
            v-else
            class="modal-body"
          >
            <h2 class="modal-title">
              {{ t('login.step2Title') }}
            </h2>

            <div class="email-display">
              <span class="email-display__text">{{ email }}</span>
              <button
                class="link-btn"
                @click="handleModify"
              >
                {{ t('login.modify') }}
              </button>
            </div>

            <p
              v-if="successMessage"
              class="success-text"
            >
              {{ successMessage }}
            </p>

            <div class="code-input-group">
              <input
                v-for="(digit, i) in codeFields"
                :key="i"
                :ref="el => { if (el) codeInputRefs[i] = el }"
                :value="digit"
                type="text"
                inputmode="numeric"
                maxlength="1"
                class="code-input"
                :data-testid="`code-input-${i}`"
                :class="{ 'code-input--error': error && !successMessage }"
                :disabled="loading"
                @input="onCodeInput(i, $event)"
                @keydown="onCodeKeydown(i, $event)"
                @paste="onCodePaste(i, $event)"
                @focus="onCodeFocus(i)"
              >
            </div>
            <p
              v-if="error"
              class="error-text"
              data-testid="code-error"
            >
              {{ error }}
            </p>

            <button
              class="btn-primary"
              data-testid="login-btn"
              :disabled="loading || codeFields.some(d => !d)"
              @click="handleLogin"
            >
              <span
                v-if="loading"
                class="btn-loading"
              />
              {{ loading ? t('login.loggingIn') : t('login.login') }}
            </button>

            <div
              class="resend-area"
              data-testid="resend-area"
            >
              <button
                v-if="countdown > 0"
                class="resend-btn resend-btn--disabled"
                data-testid="resend-btn-disabled"
                disabled
              >
                {{ t('login.resendCountdown', { countdown }) }}
              </button>
              <button
                v-else
                class="resend-btn"
                data-testid="resend-btn"
                @click="handleResend"
              >
                {{ t('login.resend') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import * as authApi from '../api/auth'
import { useAuth } from '../composables/useAuth'

const { t } = useI18n()

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:visible', 'login-success'])

const step = ref(1)
const email = ref('')
const codeFields = ref(['', '', '', '', '', ''])
const codeInputRefs = ref([])
const countdown = ref(0)
const loading = ref(false)
const error = ref('')
const successMessage = ref('')
const emailInputRef = ref(null)
const overlayRef = ref(null)

const { login: authLogin } = useAuth()

let countdownTimer = null
let pastingLock = false
let lastSendTime = 0

watch(() => props.visible, (val) => {
  if (val) {
    resetState()
    nextTick(() => {
      overlayRef.value?.focus()
      emailInputRef.value?.focus()
    })
  } else {
    clearCountdown()
  }
})

onUnmounted(() => {
  clearCountdown()
})

function clearCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function startCountdown() {
  clearCountdown()
  countdown.value = 60
  const deadline = Date.now() + 60000
  countdownTimer = setInterval(() => {
    const remaining = Math.max(0, Math.round((deadline - Date.now()) / 1000))
    countdown.value = remaining
    if (remaining <= 0) {
      clearCountdown()
    }
  }, 200)
}

function resetState() {
  step.value = 1
  email.value = ''
  codeFields.value = ['', '', '', '', '', '']
  error.value = ''
  successMessage.value = ''
  loading.value = false
  clearCountdown()
  countdown.value = 0
}

function getErrorMessage(err) {
  if (err.response?.data?.detail) {
    const detail = err.response.data.detail
    return Array.isArray(detail) ? t('login.errorBadRequest') : detail
  }
  return t('login.errorNetwork')
}

function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

async function handleSendCode() {
  if (!email.value.trim()) return
  if (!validateEmail(email.value.trim())) {
    error.value = t('login.errorInvalidEmail')
    return
  }

  email.value = email.value.trim()
  loading.value = true
  error.value = ''
  try {
    await authApi.sendCode(email.value)
    successMessage.value = t('login.successCodeSent')
    step.value = 2
    startCountdown()
    nextTick(() => {
      codeInputRefs.value[0]?.focus()
    })
  } catch (err) {
    error.value = getErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function handleResend() {
  if (Date.now() - lastSendTime < 1000) return
  lastSendTime = Date.now()
  loading.value = true
  error.value = ''
  successMessage.value = ''
  try {
    await authApi.sendCode(email.value.trim())
    successMessage.value = t('login.successCodeSent')
    codeFields.value = ['', '', '', '', '', '']
    startCountdown()
    nextTick(() => {
      codeInputRefs.value[0]?.focus()
    })
  } catch (err) {
    error.value = getErrorMessage(err)
  } finally {
    loading.value = false
  }
}

async function handleLogin() {
  const code = codeFields.value.join('')
  if (code.length !== 6) return

  loading.value = true
  error.value = ''
  try {
    const user = await authLogin(email.value.trim(), code)
    emit('login-success', user)
    emit('update:visible', false)
  } catch (err) {
    console.error('Login failed:', err)
    error.value = getErrorMessage(err)
  } finally {
    loading.value = false
  }
}

function handleModify() {
  if (loading.value) return
  step.value = 1
  error.value = ''
  successMessage.value = ''
  codeFields.value = ['', '', '', '', '', '']
  clearCountdown()
  countdown.value = 0
  nextTick(() => {
    emailInputRef.value?.focus()
  })
}

function handleClose() {
  resetState()
  emit('update:visible', false)
}

function onCodeInput(index, event) {
  if (pastingLock) return
  const val = event.target.value
  // 只允许输入一位数字
  if (val && !/^\d$/.test(val)) {
    event.target.value = ''
    return
  }
  codeFields.value[index] = val
  if (val && index < 5) {
    codeInputRefs.value[index + 1]?.focus()
  }
}

function onCodeKeydown(index, event) {
  if (event.key === 'Backspace') {
    if (!codeFields.value[index] && index > 0) {
      codeInputRefs.value[index - 1]?.focus()
    }
  }
}

function onCodePaste(index, event) {
  const pasted = event.clipboardData.getData('text')
  const digits = pasted.replace(/\D/g, '').slice(0, 6)
  if (digits.length > 0) {
    event.preventDefault()
    pastingLock = true
    for (let i = 0; i < digits.length && i < 6; i++) {
      codeFields.value[i] = digits[i]
    }
    const focusIndex = Math.min(digits.length - 1, 5)
    codeInputRefs.value[focusIndex]?.focus()
    nextTick(() => { pastingLock = false })
  }
}

function onCodeFocus(index) {
  codeInputRefs.value[index]?.select()
}
</script>

<style scoped>
.login-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  outline: none;
}

.login-modal {
  position: relative;
  width: 420px;
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  padding: var(--space-8);
}

.modal-close {
  position: absolute;
  top: 12px;
  right: 16px;
  background: none;
  border: none;
  font-size: var(--font-size-2xl);
  color: var(--color-text-muted);
  cursor: pointer;
  line-height: 1;
  padding: 4px;
}
.modal-close:hover {
  color: var(--color-text);
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-title {
  font-size: var(--font-size-20);
  font-weight: var(--font-weight-semibold);
  color: var(--color-primary);
  margin: 0;
}

.modal-subtitle {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  margin: -8px 0 0;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
}

.email-input {
  height: 40px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--radius-md);
  padding: 0 12px;
  font-size: var(--font-size-base);
  color: var(--color-text);
  outline: none;
  transition: border-color var(--transition-fast);
  box-sizing: border-box;
  width: 100%;
  font-family: var(--font-sans);
}
.email-input:focus {
  border-color: var(--color-primary);
}
.email-input::placeholder {
  color: var(--color-text-muted);
}
.email-input:disabled {
  background: var(--el-fill-color);
  cursor: not-allowed;
}

.btn-primary {
  height: 44px;
  width: 100%;
  background-color: var(--color-primary);
  color: var(--color-text-inverse);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: background-color var(--transition-fast);
}
.btn-primary:hover:not(:disabled) {
  background-color: var(--color-primary-hover);
}
.btn-primary:disabled {
  background-color: var(--el-border-color);
  color: var(--color-text-muted);
  cursor: not-allowed;
}

.btn-loading {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: var(--color-text-inverse);
  border-radius: var(--radius-full);
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-text {
  font-size: var(--font-size-sm);
  color: var(--color-danger);
  margin: 2px 0 0;
}

.success-text {
  font-size: var(--font-size-sm);
  color: var(--color-success);
  margin: 0;
}

/* 邮箱只读显示 */
.email-display {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
}
.email-display__text {
  font-weight: var(--font-weight-medium);
}

.link-btn {
  background: none;
  border: none;
  color: var(--color-primary);
  font-size: var(--font-size-sm);
  cursor: pointer;
  padding: 0;
}
.link-btn:hover {
  text-decoration: underline;
}

/* 验证码输入格 */
.code-input-group {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.code-input {
  width: 48px;
  height: 56px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--radius-md);
  text-align: center;
  font-size: var(--font-size-2xl);
  font-family: var(--font-mono);
  color: var(--color-text);
  outline: none;
  transition: border-color var(--transition-fast);
  box-sizing: border-box;
}
.code-input:focus {
  border-color: var(--color-primary);
}
.code-input--error {
  border-color: var(--color-danger);
}
.code-input:disabled {
  background: var(--el-fill-color);
  cursor: not-allowed;
}

.resend-area {
  display: flex;
  justify-content: center;
}

.resend-btn {
  background: none;
  border: none;
  font-size: var(--font-size-base);
  color: var(--color-primary);
  cursor: pointer;
  padding: 0;
}
.resend-btn:hover {
  text-decoration: underline;
}
.resend-btn--disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
  text-decoration: none;
}

/* 过渡动画 */
.modal-enter-active {
  transition: opacity 200ms ease-in-out, transform 200ms ease-in-out;
}
.modal-leave-active {
  transition: opacity 200ms ease-in-out, transform 200ms ease-in-out;
}
.modal-enter-from {
  opacity: 0;
  transform: scale(0.95);
}
.modal-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

/* Story 24.0 hub (AC2): mobile (<768px) modal adaptation — narrower width,
   ≥44px touch targets on inputs/buttons, no horizontal overflow. */
@media (max-width: 767px) {
  .login-modal {
    width: calc(100vw - 32px);
    max-width: 420px;
    padding: var(--space-6);
  }

  .login-overlay {
    padding: 0 4px;
  }

  .modal-close {
    padding: 14px;
  }

  .email-input {
    height: 44px;
  }

  .btn-primary {
    min-height: 44px;
  }

  .code-input-group {
    gap: 4px;
  }

  .code-input {
    width: 40px;
    height: 44px;
    font-size: var(--font-size-xl);
    min-width: 0;
  }

  .link-btn,
  .resend-btn {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
  }

  .email-display {
    flex-wrap: wrap;
    word-break: break-all;
  }
}
</style>
