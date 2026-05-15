<template>
  <el-dialog
    v-model="dialogVisible"
    title="Submit New Task"
    width="720px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="task-form"
    >
      <div class="form-section">
        <div class="section-title">Upload Files</div>
        <el-row :gutter="16">
          <el-col :span="12">
            <FileUpload
              ref="h5adUploadRef"
              v-model="form.h5adFile"
              title="H5AD File"
              file-type="h5ad"
              :max-size-m-b="1024"
              @validation-error="handleH5adError"
              @file-change="handleH5adChange"
            />
          </el-col>
          <el-col :span="12">
            <FileUpload
              ref="fastaUploadRef"
              v-model="form.fastaFile"
              title="FASTA File"
              file-type="fasta"
              :max-size-m-b="1024"
              @validation-error="handleFastaError"
              @file-change="handleFastaChange"
            />
          </el-col>
        </el-row>
      </div>

      <div class="form-section">
        <div class="section-title">Task Parameters</div>
        <el-form-item label="Organ Type" prop="organ" class="form-item-inline">
          <el-select
            v-model="form.organ"
            placeholder="Please select organ type"
            style="width: 100%"
          >
            <el-option
              v-for="organ in organOptions"
              :key="organ"
              :label="organ"
              :value="organ"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="Reference Species" prop="modelSpecies" class="form-item-inline">
          <el-select
            v-model="form.modelSpecies"
            multiple
            placeholder="Please select reference species (at least 1)"
            style="width: 100%"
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
            <el-form-item label="Cluster Key" prop="clusterKey">
              <el-input
                v-model="form.clusterKey"
                placeholder="leiden"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Task Label" prop="label">
              <el-input
                v-model="form.label"
                placeholder="Please enter a unique label"
                :loading="validatingLabel"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </div>

      <!-- 可见性 toggle：仅登录用户可见 -->
      <div v-if="isLoggedIn" class="form-section">
        <div class="section-title">Visibility</div>
        <div class="visibility-toggle">
          <span class="visibility-label">可见性:</span>
          <el-switch
            :model-value="form.visibility"
            active-value="private"
            inactive-value="public"
            active-color="#1E3A5F"
            inactive-color="#CBD5E0"
            @change="handleVisibilityChange"
          />
          <span class="visibility-text">
            {{ form.visibility === 'private' ? '私有' : '公开' }}
          </span>
        </div>
      </div>
    </el-form>

    <template #footer>
      <span class="dialog-footer">
        <div v-if="!isLoggedIn" class="public-hint">
          未登录状态下提交的任务为公共任务，无需登录即可提交
        </div>
        <el-button @click="handleClose">Cancel</el-button>
        <el-button
          type="primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          Submit Task
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import FileUpload from './FileUpload.vue'
import { uploadFiles } from '../api/upload.js'
import { getConfigOptions, validateLabel } from '../api/config.js'
import { createTask } from '../api/tasks.js'
import { websocketService } from '../services/websocketService.js'

onUnmounted(() => {
  if (labelValidateTimer) {
    clearTimeout(labelValidateTimer)
  }
})

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  isLoggedIn: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:visible', 'submit', 'status-update'])

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

watch(() => props.visible, (newVal) => {
  if (newVal) {
    loadConfigOptions()
  }
})

const formRef = ref(null)
const h5adUploadRef = ref(null)
const fastaUploadRef = ref(null)
const submitting = ref(false)
const confirming = ref(false)  // guard: prevent stacked confirm dialogs

const form = ref({
  h5adFile: null,
  fastaFile: null,
  organ: '',
  modelSpecies: [],
  clusterKey: 'leiden',
  label: '',
  visibility: 'private'
})

const organOptions = ref([])
const speciesOptions = ref([])
const loadingOptions = ref(false)
const validatingLabel = ref(false)
let labelValidateTimer = null

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba'
]

async function loadConfigOptions() {
  loadingOptions.value = true
  try {
    const response = await getConfigOptions()
    if (response.success && response.data) {
      // Filter out 'unknown' organ type
      organOptions.value = (response.data.organs || []).filter(
        organ => organ.toLowerCase() !== 'unknown'
      )
      // Filter species to allowed list (case-insensitive)
      const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
      speciesOptions.value = (response.data.species || []).filter(
        species => allowedLower.includes(species.toLowerCase())
      )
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
      form.value.visibility = 'public'
    } catch {
      // 取消 → toggle 保持 private（el-switch 使用 :model-value 绑定，不会自动跳动）
    } finally {
      confirming.value = false
    }
  } else {
    form.value.visibility = 'private'
  }
}

const rules = {
  organ: [
    { required: true, message: 'Please select organ type', trigger: 'change' }
  ],
  modelSpecies: [
    { required: true, message: 'Please select at least one reference species', trigger: 'change' }
  ],
  label: [
    { required: true, message: 'Please enter task label', trigger: 'blur' },
    { validator: validateLabelUnique, trigger: 'blur' }
  ]
}

function handleH5adError(error) {
  ElMessage.error(error)
}

function handleFastaError(error) {
  ElMessage.error(error)
}

function handleH5adChange(file) {
  form.value.h5adFile = file
}

function handleFastaChange(file) {
  form.value.fastaFile = file
}

function handleClose() {
  formRef.value?.resetFields()
  form.value = {
    h5adFile: null,
    fastaFile: null,
    organ: '',
    modelSpecies: [],
    clusterKey: 'leiden',
    label: '',
    visibility: 'private'
  }
  h5adUploadRef.value?.clearFile()
  fastaUploadRef.value?.clearFile()
  dialogVisible.value = false
}

async function handleSubmit() {
  if (!form.value.h5adFile) {
    ElMessage.error('Please upload h5ad file')
    return
  }

  if (!form.value.fastaFile) {
    ElMessage.error('Please upload fasta file')
    return
  }

  try {
    submitting.value = true
    await formRef.value?.validate()

    const files = [
      { ...form.value.h5adFile, fileType: 'h5ad' },
      { ...form.value.fastaFile, fileType: 'fasta' }
    ]

    const uploadResults = await uploadFiles(files)

    const h5adResult = uploadResults[0]
    const fastaResult = uploadResults[1]

    if (!h5adResult?.success || !fastaResult?.success) {
      console.error('Upload failed:', h5adResult, fastaResult)
      throw new Error('File upload failed')
    }

    const taskData = {
      label: form.value.label,
      organ: form.value.organ,
      modelSpecies: form.value.modelSpecies,
      clusterKey: form.value.clusterKey || 'leiden',
      h5adTempPath: h5adResult.data?.filepath || h5adResult.data?.temp_path,
      fastaTempPath: fastaResult.data?.filepath || fastaResult.data?.temp_path,
      h5adOriginalName: h5adResult.data?.filename || h5adResult.data?.original_filename,
      fastaOriginalName: fastaResult.data?.filename || fastaResult.data?.original_filename,
      visibility: props.isLoggedIn ? form.value.visibility : undefined
    }

    const taskResponse = await createTask(taskData)

    if (!taskResponse.success) {
      throw new Error(taskResponse.message || 'Failed to create task')
    }

    // After successful task submission, subscribe to WebSocket for real-time status
    const taskId = taskResponse.data?.label || taskResponse.task_id
    if (taskId) {
      websocketService.subscribe(taskId, null, (statusData) => {
        emit('status-update', statusData)
      })
    }

    ElMessage.success('Task submitted successfully')
    emit('submit')
    handleClose()
  } catch (error) {
    if (error !== false) {
      const detail = error.response?.data?.detail || error.message
      // AC #4: 登录用户配额已满
      if (detail?.includes('任务数量已达上限')) {
        ElMessage.error('任务数量已达上限（10个），请删除部分任务后再提交')
        return
      }
      ElMessage.error(detail || 'Failed to submit task')
      console.error('Submission failed:', error)
    }
  } finally {
    submitting.value = false
  }
}

function open() {
  loadConfigOptions()
  dialogVisible.value = true
}

defineExpose({
  open
})
</script>

<style scoped>
:deep(.el-dialog__header) {
  padding: 16px 20px;
  margin-right: 0;
  border-bottom: 1px solid #e8e8e8;
}

:deep(.el-dialog__title) {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

:deep(.el-dialog__body) {
  padding: 20px;
}

.task-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  padding-bottom: 8px;
  border-bottom: 1px solid #ebeef5;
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
}

:deep(.el-select) {
  width: 100%;
}

:deep(.el-input__inner) {
  height: 32px;
  line-height: 32px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:deep(.el-button) {
  padding: 8px 16px;
  font-size: 13px;
}

:deep(.el-button--primary) {
  background-color: #409eff;
  border-color: #409eff;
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
  text-align: left;
}
</style>
