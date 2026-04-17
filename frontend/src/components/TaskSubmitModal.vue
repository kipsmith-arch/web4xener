<template>
  <el-dialog
    v-model="dialogVisible"
    title="提交新任务"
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
        <div class="section-title">上传文件</div>
        <el-row :gutter="16">
          <el-col :span="12">
            <FileUpload
              ref="h5adUploadRef"
              v-model="form.h5adFile"
              title="H5AD 文件"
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
              title="FASTA 文件"
              file-type="fasta"
              :max-size-m-b="1024"
              @validation-error="handleFastaError"
              @file-change="handleFastaChange"
            />
          </el-col>
        </el-row>
      </div>

      <div class="form-section">
        <div class="section-title">任务参数</div>
        <el-form-item label="组织类型" prop="organ" class="form-item-inline">
          <el-select
            v-model="form.organ"
            placeholder="请选择组织类型"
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

        <el-form-item label="参考物种" prop="modelSpecies" class="form-item-inline">
          <el-select
            v-model="form.modelSpecies"
            multiple
            placeholder="请选择参考物种（至少1个）"
            style="width: 100%"
          >
            <el-option
              v-for="species in speciesOptions"
              :key="species"
              :label="species"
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
            <el-form-item label="任务标签" prop="label">
              <el-input
                v-model="form.label"
                placeholder="请输入唯一标签"
                :loading="validatingLabel"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </div>
    </el-form>

    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
        <el-button
          type="primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          提交任务
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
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

const form = ref({
  h5adFile: null,
  fastaFile: null,
  organ: '',
  modelSpecies: [],
  clusterKey: 'leiden',
  label: ''
})

const organOptions = ref([])
const speciesOptions = ref([])
const loadingOptions = ref(false)
const validatingLabel = ref(false)
let labelValidateTimer = null

async function loadConfigOptions() {
  loadingOptions.value = true
  try {
    const response = await getConfigOptions()
    if (response.success && response.data) {
      organOptions.value = response.data.organs || []
      speciesOptions.value = response.data.species || []
    }
  } catch (error) {
    console.error('加载配置选项失败:', error)
    ElMessage.error('加载配置选项失败')
  } finally {
    loadingOptions.value = false
  }
}

function validateLabelUnique(rule, value, callback) {
  if (labelValidateTimer) {
    clearTimeout(labelValidateTimer)
  }
  
  if (!value) {
    callback(new Error('请输入任务标签'))
    return
  }
  
  labelValidateTimer = setTimeout(async () => {
    validatingLabel.value = true
    try {
      const response = await validateLabel(value)
      if (!response.valid) {
        callback(new Error(response.message || '标签已存在'))
      } else {
        callback()
      }
    } catch (error) {
      callback(new Error('验证标签失败'))
    } finally {
      validatingLabel.value = false
    }
  }, 500)
}

const rules = {
  organ: [
    { required: true, message: '请选择组织类型', trigger: 'change' }
  ],
  modelSpecies: [
    { required: true, message: '请至少选择一个参考物种', trigger: 'change' }
  ],
  label: [
    { required: true, message: '请输入任务标签', trigger: 'blur' },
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
    label: ''
  }
  h5adUploadRef.value?.clearFile()
  fastaUploadRef.value?.clearFile()
  dialogVisible.value = false
}

async function handleSubmit() {
  if (!form.value.h5adFile) {
    ElMessage.error('请上传 h5ad 文件')
    return
  }

  if (!form.value.fastaFile) {
    ElMessage.error('请上传 fasta 文件')
    return
  }

  try {
    await formRef.value?.validate()

    submitting.value = true

    const files = [
      { ...form.value.h5adFile, fileType: 'h5ad' },
      { ...form.value.fastaFile, fileType: 'fasta' }
    ]

    const uploadResults = await uploadFiles(files)

    const h5adResult = uploadResults[0]
    const fastaResult = uploadResults[1]

    if (!h5adResult?.success || !fastaResult?.success) {
      console.error('Upload failed:', h5adResult, fastaResult)
      throw new Error('文件上传失败')
    }

    const taskData = {
      label: form.value.label,
      organ: form.value.organ,
      modelSpecies: form.value.modelSpecies,
      clusterKey: form.value.clusterKey || 'leiden',
      h5adTempPath: h5adResult.data?.filepath || h5adResult.data?.temp_path,
      fastaTempPath: fastaResult.data?.filepath || fastaResult.data?.temp_path,
      h5adOriginalName: h5adResult.data?.filename || h5adResult.data?.original_filename,
      fastaOriginalName: fastaResult.data?.filename || fastaResult.data?.original_filename
    }

    const taskResponse = await createTask(taskData)

    if (!taskResponse.success) {
      throw new Error(taskResponse.message || '任务创建失败')
    }

    // 任务提交成功后，订阅WebSocket获取实时状态
    const taskId = taskResponse.data?.label || taskResponse.task_id
    if (taskId) {
      websocketService.subscribe(taskId, null, (statusData) => {
        emit('status-update', statusData)
      })
    }

    ElMessage.success('任务提交成功')
    emit('submit')
    handleClose()
  } catch (error) {
    if (error !== false) {
      ElMessage.error(error.message || '任务提交失败')
      console.error('提交失败:', error)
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
</style>
