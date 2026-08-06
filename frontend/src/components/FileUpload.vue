<template>
  <div
    class="file-upload-wrapper"
    data-testid="file-upload-wrapper"
  >
    <div class="upload-section">
      <div class="upload-title">
        {{ title }}
      </div>
      <el-upload
        ref="uploadRef"
        class="upload-area"
        :class="{ 'is-dragger': isDragging }"
        :drag="true"
        :multiple="false"
        :auto-upload="false"
        :show-file-list="false"
        :before-upload="handleBeforeUpload"
        :on-change="handleChange"
        :on-exceed="handleExceed"
        :accept="accept"
        :limit="1"
        @drag-enter="handleDragEnter"
        @dragleave="handleDragLeave"
      >
        <div class="upload-content">
          <el-icon class="upload-icon">
            <UploadFilled />
          </el-icon>
          <div class="upload-text">
            Drag {{ fileTypeName }} file here, or <em>click to upload</em>
          </div>
          <div class="upload-hint">
            Supported formats: {{ acceptedExtensions }}, max {{ maxSizeMB }}MB
          </div>
        </div>
      </el-upload>

      <div
        v-if="file"
        class="file-info"
      >
        <div class="file-name">
          <el-icon><Document /></el-icon>
          <span>{{ file.name }}</span>
        </div>
        <div class="file-size">
          {{ formatFileSize(file.size) }}
        </div>
        <el-button
          type="danger"
          link
          @click="handleRemove"
        >
          <el-icon><Delete /></el-icon>
          Remove
        </el-button>
      </div>

      <div
        v-if="errorMessage"
        class="error-message"
      >
        <el-icon><WarningFilled /></el-icon>
        {{ errorMessage }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { UploadFilled, Document, Delete, WarningFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: {
    type: Object,
    default: null
  },
  title: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    required: true,
    validator: (value) => ['h5ad', 'fasta'].includes(value)
  },
  maxSizeMB: {
    type: Number,
    default: 1024
  }
})

const emit = defineEmits(['update:modelValue', 'file-change', 'validation-error'])

const uploadRef = ref(null)
const file = ref(null)
const errorMessage = ref('')
const isDragging = ref(false)

const acceptedExtensions = computed(() => {
  return props.fileType === 'h5ad' ? '.h5ad' : '.fa, .fasta'
})

const accept = computed(() => {
  return props.fileType === 'h5ad' ? '.h5ad' : '.fa,.fasta'
})

const fileTypeName = computed(() => {
  return props.fileType === 'h5ad' ? 'H5AD' : 'FASTA'
})

const MAX_FILE_SIZE = computed(() => props.maxSizeMB * 1024 * 1024)

function formatFileSize(size) {
  if (size < 1024) return size + ' B'
  if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB'
  if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + ' MB'
  return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
}

function validateFile(file) {
  const ext = file.name.split('.').pop().toLowerCase()

  if (props.fileType === 'h5ad') {
    if (ext !== 'h5ad') {
      return '[Format Error] Invalid h5ad file format'
    }
  } else if (props.fileType === 'fasta') {
    if (!['fa', 'fasta'].includes(ext)) {
      return '[Format Error] Invalid fasta file format'
    }
  }

  if (file.size > MAX_FILE_SIZE.value) {
    return `[File Too Large] Upload exceeds ${props.maxSizeMB}MB limit`
  }

  return null
}

function handleBeforeUpload(rawFile) {
  return false
}

function handleChange(uploadFile, uploadFiles) {
  errorMessage.value = ''

  if (!uploadFile || !uploadFile.raw) {
    return
  }

  const validationError = validateFile(uploadFile.raw)
  if (validationError) {
    errorMessage.value = validationError
    emit('validation-error', validationError)
    uploadRef.value?.clearFiles()
    return
  }

  file.value = {
    name: uploadFile.name,
    size: uploadFile.size,
    raw: uploadFile.raw
  }
  emit('update:modelValue', file.value)
  emit('file-change', file.value)
}

function handleExceed() {
  ElMessage.warning('Only one file can be uploaded. Please remove the current file first.')
}

function handleRemove() {
  file.value = null
  errorMessage.value = ''
  emit('update:modelValue', null)
  emit('file-change', null)
  uploadRef.value?.clearFiles()
}

function handleDragEnter() {
  isDragging.value = true
}

function handleDragLeave() {
  isDragging.value = false
}

function getFile() {
  return file.value
}

function clearFile() {
  handleRemove()
}

defineExpose({
  getFile,
  clearFile
})
</script>

<style scoped>
.file-upload-wrapper {
  width: 100%;
}

.upload-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-title {
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
  margin-bottom: 4px;
}

.upload-area {
  width: 100%;
}

.upload-area :deep(.el-upload-dragger) {
  width: 100%;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg);
  transition: all var(--transition-normal);
}

.upload-area :deep(.el-upload-dragger:hover),
.upload-area.is-dragger :deep(.el-upload-dragger) {
  border-color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.upload-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.upload-icon {
  font-size: var(--font-size-3xl);
  color: var(--color-text-muted);
}

.upload-text {
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
}

.upload-text em {
  color: var(--color-primary);
  font-style: normal;
  text-decoration: underline;
}

.upload-hint {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.file-info {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background-color: var(--color-success-light);
  border: 1px solid var(--color-success-light);
  border-radius: var(--radius-md);
}

.file-name {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  overflow: hidden;
}

.file-name .el-icon {
  color: var(--color-success);
}

.file-name span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.error-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background-color: var(--color-danger-light);
  border: 1px solid var(--color-danger-light);
  border-radius: var(--radius-md);
  color: var(--color-danger);
  font-size: var(--font-size-sm);
}

/* Story 24.A2 (AC2): the Remove link button needs a ≥44×44px touch target
   (UX-DR24 / mobile-contract.md §6.4). Applied below 1024px to match the
   form's single-column tablet rules (review D1). Desktop unchanged. */
@media (max-width: 1023px) {
  .file-info :deep(.el-button) {
    min-height: 44px;
    min-width: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
