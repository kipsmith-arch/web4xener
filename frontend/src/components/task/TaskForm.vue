<template>
  <div
    class="task-form"
    data-testid="task-form"
  >
    <h3 class="form-title">
      提交新任务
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
        <div class="visibility-toggle">
          <span class="visibility-label">可见性:</span>
          <el-switch
            :model-value="form.visibility"
            active-value="private"
            inactive-value="public"
            active-color="#1E3A5F"
            inactive-color="#CBD5E0"
            data-testid="submit-visibility-switch"
            @change="handleVisibilityChange"
          />
          <span class="visibility-text">
            {{ form.visibility === 'private' ? '私有' : '公开' }}
          </span>
        </div>
      </div>

      <div
        v-if="!isLoggedIn"
        class="public-hint"
        data-testid="public-task-hint"
      >
        未登录状态下提交的任务为公共任务，无需登录即可提交
      </div>

      <div class="form-actions">
        <el-button
          :disabled="submitting"
          @click="handleCancel"
        >
          取消
        </el-button>
        <el-button
          type="primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          提交任务
        </el-button>
      </div>
    </el-form>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import FileUpload from '@/components/FileUpload.vue'
import { uploadFiles } from '@/api/upload.js'
import { getConfigOptions, validateLabel } from '@/api/config.js'
import { createTask } from '@/api/tasks.js'

const emit = defineEmits(['submit-success', 'cancel'])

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
    ElMessage.error('Failed to load config options')
  } finally {
    loadingOptions.value = false
  }
}

function validateLabelUnique(rule, value, callback) {
  if (labelValidateTimer) {
    clearTimeout(labelValidateTimer)
  }

  if (!value) {
    callback(new Error('Please enter a task label'))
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
      callback(new Error('Failed to validate label'))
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
        '确定切换为公开？',
        '该任务将向所有人展示',
        { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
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

const rules = {
  organ: [
    { required: true, message: 'Please select organ type', trigger: 'change' },
  ],
  modelSpecies: [
    { required: true, message: 'Please select at least one reference species', trigger: 'change' },
  ],
  label: [
    { required: true, message: 'Please enter task label', trigger: 'blur' },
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
    ElMessage.error('Please upload h5ad file')
    return
  }

  if (!form.fastaFile) {
    ElMessage.error('Please upload fasta file')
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
      throw new Error(taskResponse.message || 'Failed to create task')
    }

    if (taskResponse.purged_oldest) {
      ElMessage.success('旧任务已自动清理，新任务提交成功')
    } else {
      ElMessage.success('Task submitted successfully')
    }

    resetForm()
    if (isMounted) {
      emit('submit-success')
    }
  } catch (error) {
    if (error !== false) {
      const detail = error.response?.data?.detail || error.message
      if (detail?.includes('任务数量已达上限')) {
        ElMessage.error('任务数量已达上限（10个），请删除部分任务后再提交')
        return
      }
      ElMessage.error(detail || 'Failed to submit task')
      console.error('Submission failed:', error)
    }
  } finally {
    if (isMounted) submitting.value = false
  }
}
</script>

<style scoped>
.task-form {
  padding: 24px;
}

.form-title {
  margin: 0 0 20px;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.form-section {
  margin-bottom: 20px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  padding-bottom: 8px;
  margin-bottom: 12px;
  border-bottom: 1px solid #ebeef5;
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
  font-size: 13px;
  font-weight: 500;
  color: #606266;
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
  font-size: 13px;
  font-weight: 500;
  color: #606266;
}

.visibility-text {
  font-size: 13px;
  color: #606266;
}

.public-hint {
  font-size: 14px;
  color: #718096;
  margin-bottom: 12px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid #ebeef5;
}

:deep(.el-button--primary) {
  background-color: #1E3A5F;
  border-color: #1E3A5F;
}

:deep(.el-button--primary:hover) {
  background-color: #2c4a72;
  border-color: #2c4a72;
}
</style>
