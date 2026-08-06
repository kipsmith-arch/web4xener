<template>
  <div
    class="task-form"
    data-testid="task-form"
  >
    <h3 class="form-title">
      {{ t('task.form.title') }}
    </h3>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
    >
      <div class="form-section">
        <div class="section-title">
          Upload Files
        </div>
        <div class="file-upload-row">
          <FileUpload
            ref="h5adUploadRef"
            v-model="form.h5adFile"
            title="H5AD File"
            file-type="h5ad"
            :max-size-m-b="1024"
            @validation-error="handleH5adError"
            @file-change="handleH5adChange"
          />
          <FileUpload
            ref="fastaUploadRef"
            v-model="form.fastaFile"
            title="FASTA File"
            file-type="fasta"
            :max-size-m-b="1024"
            @validation-error="handleFastaError"
            @file-change="handleFastaChange"
          />
        </div>
      </div>

      <div class="form-section">
        <div class="section-title">
          Task Parameters
        </div>
        <el-form-item
          label="Organ Type"
          prop="organ"
          class="form-item-inline"
        >
          <el-select
            v-model="form.organ"
            placeholder="Please select organ type"
            style="width: 100%"
            popper-class="task-form-select-popper"
            :loading="loadingOptions"
          >
            <el-option
              v-for="organ in organOptions"
              :key="organ"
              :label="organ"
              :value="organ"
            />
          </el-select>
        </el-form-item>

        <el-form-item
          label="Reference Species"
          prop="modelSpecies"
          class="form-item-inline"
        >
          <el-select
            v-model="form.modelSpecies"
            multiple
            placeholder="Please select reference species (at least 1)"
            style="width: 100%"
            popper-class="task-form-select-popper"
            :loading="loadingOptions"
          >
            <el-option
              v-for="species in speciesOptions"
              :key="species"
              :label="species.replace(/_/g, ' ')"
              :value="species"
            />
          </el-select>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item
              label="Cluster Key"
              prop="clusterKey"
            >
              <el-input
                v-model="form.clusterKey"
                placeholder="leiden"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item
              label="Task Label"
              prop="label"
            >
              <el-input
                v-model="form.label"
                placeholder="Please enter a unique label"
                :loading="validatingLabel"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </div>

      <div
        v-if="isLoggedIn"
        class="form-section"
        data-testid="submit-visibility-section"
      >
        <div class="section-title">
          Visibility
        </div>
        <div
          class="visibility-toggle"
          data-testid="submit-visibility-toggle"
          @click="handleVisibilityRowClick"
        >
          <span class="visibility-label">{{ t('task.form.visibilityLabel') }}</span>
          <el-switch
            :model-value="form.visibility"
            active-value="private"
            inactive-value="public"
            active-color="#0D7377"
            inactive-color="#CBD5E0"
            data-testid="submit-visibility-switch"
            @change="handleVisibilityChange"
            @click.stop
          />
          <span class="visibility-text">
            {{ form.visibility === 'private' ? t('common.private') : t('common.public') }}
          </span>
        </div>
      </div>

      <div
        v-if="!isLoggedIn"
        class="public-hint"
        data-testid="public-task-hint"
      >
        {{ t('task.form.publicHint') }}
      </div>

      <div class="form-actions">
        <el-button
          :disabled="submitting"
          @click="handleCancel"
        >
          {{ t('common.cancel') }}
        </el-button>
        <el-button
          type="primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          {{ t('task.form.submit') }}
        </el-button>
      </div>
    </el-form>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, ElMessageBox } from 'element-plus'
import FileUpload from '@/components/FileUpload.vue'
import { uploadFiles } from '@/api/upload.js'
import { getConfigOptions, validateLabel } from '@/api/config.js'
import { createTask } from '@/api/tasks.js'

const emit = defineEmits(['submit-success', 'cancel'])
const { t } = useI18n()

const props = defineProps({
  isLoggedIn: {
    type: Boolean,
    default: false,
  },
  initialVisible: {
    type: String,
    default: 'private',
  },
})

const formRef = ref(null)
const h5adUploadRef = ref(null)
const fastaUploadRef = ref(null)
const submitting = ref(false)
const confirming = ref(false)
let isMounted = false
const loadingOptions = ref(false)
const validatingLabel = ref(false)
let labelValidateTimer = null

const form = reactive({
  h5adFile: null,
  fastaFile: null,
  organ: '',
  modelSpecies: [],
  clusterKey: 'leiden',
  label: '',
  visibility: 'private',
})

const organOptions = ref([])
const speciesOptions = ref([])

onMounted(() => {
  isMounted = true
  loadConfigOptions()
})

onUnmounted(() => {
  isMounted = false
  if (labelValidateTimer) {
    clearTimeout(labelValidateTimer)
  }
})

async function loadConfigOptions() {
  loadingOptions.value = true
  try {
    const response = await getConfigOptions()
    if (response.success && response.data) {
      organOptions.value = (response.data.organs || []).filter(
        organ => organ.toLowerCase() !== 'unknown'
      )
      speciesOptions.value = response.data.species || []
    }
  } catch (error) {
    console.error('Failed to load config options:', error)
    ElMessage.error(t('task.error.loadConfig'))
  } finally {
    loadingOptions.value = false
  }
}

function validateLabelUnique(rule, value, callback) {
  if (labelValidateTimer) {
    clearTimeout(labelValidateTimer)
  }

  if (!value) {
    callback(new Error(t('task.form.labelEmpty')))
    return
  }

  labelValidateTimer = setTimeout(async () => {
    validatingLabel.value = true
    try {
      const response = await validateLabel(value)
      if (!response.valid) {
        callback(new Error(response.message || 'Label already exists'))
      } else {
        callback()
      }
    } catch (error) {
      callback(new Error(t('task.form.labelValidateFailed')))
    } finally {
      validatingLabel.value = false
    }
  }, 500)
}

async function handleVisibilityChange(newVal) {
  if (confirming.value) return
  if (newVal === 'public') {
    confirming.value = true
    try {
      await ElMessageBox.confirm(
        t('task.form.confirmQuestion'),
        t('task.form.confirmStatement'),
        { confirmButtonText: t('task.form.confirmOk'), cancelButtonText: t('task.form.confirmCancel'), type: 'warning' }
      )
      form.visibility = 'public'
    } catch {
      // cancelled — el-switch stays private via :model-value binding
    } finally {
      confirming.value = false
    }
  } else {
    form.visibility = 'private'
  }
}

function handleVisibilityRowClick() {
  handleVisibilityChange(form.visibility === 'private' ? 'public' : 'private')
}

const rules = {
  organ: [
    { required: true, message: t('task.form.organRequired'), trigger: 'change' },
  ],
  modelSpecies: [
    { required: true, message: t('task.form.speciesRequired'), trigger: 'change' },
  ],
  label: [
    { required: true, message: t('task.form.labelRequired'), trigger: 'blur' },
    { validator: validateLabelUnique, trigger: 'blur' },
  ],
}

function handleH5adError(error) {
  ElMessage.error(error)
}

function handleFastaError(error) {
  ElMessage.error(error)
}

function handleH5adChange(file) {
  form.h5adFile = file
}

function handleFastaChange(file) {
  form.fastaFile = file
}

function resetForm() {
  formRef.value?.resetFields()
  form.h5adFile = null
  form.fastaFile = null
  form.organ = ''
  form.modelSpecies = []
  form.clusterKey = 'leiden'
  form.label = ''
  form.visibility = props.initialVisible
  h5adUploadRef.value?.clearFile()
  fastaUploadRef.value?.clearFile()
}

function handleCancel() {
  resetForm()
  emit('cancel')
}

async function handleSubmit() {
  if (!isMounted) return
  if (!form.h5adFile) {
    ElMessage.error(t('task.error.uploadH5adMissing'))
    return
  }

  if (!form.fastaFile) {
    ElMessage.error(t('task.error.uploadFastaMissing'))
    return
  }

  try {
    submitting.value = true
    await formRef.value?.validate()
    if (!isMounted) return

    const files = [
      { ...form.h5adFile, fileType: 'h5ad' },
      { ...form.fastaFile, fileType: 'fasta' },
    ]

    const uploadResults = await uploadFiles(files)

    const h5adResult = uploadResults[0]
    const fastaResult = uploadResults[1]

    if (!h5adResult?.success || !fastaResult?.success) {
      console.error('Upload failed:', h5adResult, fastaResult)
      throw new Error('File upload failed')
    }

    const taskData = {
      label: form.label,
      organ: form.organ,
      modelSpecies: form.modelSpecies,
      clusterKey: form.clusterKey || 'leiden',
      h5adTempPath: h5adResult.data?.filepath || h5adResult.data?.temp_path,
      fastaTempPath: fastaResult.data?.filepath || fastaResult.data?.temp_path,
      h5adOriginalName: h5adResult.data?.filename || h5adResult.data?.original_filename,
      fastaOriginalName: fastaResult.data?.filename || fastaResult.data?.original_filename,
      visibility: props.isLoggedIn ? form.visibility : undefined,
    }

    const taskResponse = await createTask(taskData)

    if (!taskResponse.success) {
      const msg = taskResponse.message || ''
      if (msg.includes('上限') || msg.includes('quota')) {
        ElMessage.error(t('task.error.quotaExceeded'))
        return
      }
      throw new Error(msg || 'Failed to create task')
    }

    if (taskResponse.purged_oldest) {
      ElMessage.success(t('task.status.purged'))
    } else {
      ElMessage.success(t('task.status.submitted'))
    }

    resetForm()
    if (isMounted) {
      emit('submit-success')
    }
  } catch (error) {
    if (error !== false) {
      const detail = error.response?.data?.detail || error.message
      // Quota rejection arrives as a non-2xx (axios rejects → this catch
      // block) with a Chinese/`quota` backend message. Detect it here too so
      // the user sees the localised `task.error.quotaExceeded` text instead of
      // the raw backend string — mirror of the success-path branch above.
      if (detail && (String(detail).includes('上限') || String(detail).includes('quota'))) {
        ElMessage.error(t('task.error.quotaExceeded'))
      } else {
        ElMessage.error(detail || t('task.error.submitGeneric'))
      }
      console.error('Submission failed:', error)
    }
  } finally {
    if (isMounted) submitting.value = false
  }
}
</script>

<style scoped>
.task-form {
  padding: var(--space-6);
}

.form-title {
  margin: 0 0 20px;
  font-size: var(--font-size-title, 17px);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
}

.form-section {
  margin-bottom: 20px;
}

.section-title {
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
  padding-bottom: 8px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-light);
}

.file-upload-row {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-item-inline {
  margin-bottom: 12px;
}

:deep(.el-form-item) {
  margin-bottom: 12px;
}

:deep(.el-form-item__label) {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
  line-height: 24px;
  padding-bottom: 0;
}

:deep(.el-select) {
  width: 100%;
}

:deep(.el-input__inner) {
  height: 32px;
  line-height: 32px;
}

.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 12px;
}

.visibility-label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
}

.visibility-text {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.public-hint {
  font-size: var(--font-size-base);
  color: var(--color-text-muted);
  margin-bottom: 12px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-light);
}

:deep(.el-button--primary) {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

:deep(.el-button--primary:hover) {
  background-color: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

/* Story 24.A2 (AC1/AC2): form lives in the right sidebar, which shrinks to
   40% on tablets (768–1023px, RightSidebar 24.A1), so the single-column
   reflow + ≥44px touch targets apply up to 1023px. Desktop ≥1024px (400px
   sidebar) unchanged. Review D1 — decision → extend mobile rules to tablet. */
@media (max-width: 1023px) {
  :deep(.el-col) {
    width: 100% !important;
    flex: 0 0 100% !important;
    max-width: 100% !important;
  }

  :deep(.el-input__inner) {
    height: 44px;
    line-height: 44px;
  }

  :deep(.el-input__suffix) {
    line-height: 44px;
  }

  :deep(.el-select__wrapper) {
    min-height: 44px;
  }

  .form-actions :deep(.el-button) {
    min-height: 44px;
  }

  .visibility-toggle {
    min-height: 44px;
    cursor: pointer;
  }
}
</style>

<style>
/* Story 24.A2 (AC2): el-select options render in a body-teleported popper, so
   the scoped :deep rules cannot reach them. Raise option rows to ≥44px touch
   targets (mobile-contract §6.4) below 1024px, scoped to this form's poppers
   via popper-class. Review P3 → patch. */
@media (max-width: 1023px) {
  .task-form-select-popper .el-select-dropdown__item {
    height: 44px;
    line-height: 44px;
  }
}
</style>
