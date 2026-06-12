<script setup>
import { ref, watch, onMounted } from 'vue'
import { Monitor, User, Setting } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const authReady = ref(false)
const { isAdmin, checkAuth } = useAuth()

const adminCards = [
  { icon: Monitor, title: '系统状态', testid: 'admin-card-status' },
  { icon: User, title: '用户管理', testid: 'admin-card-users' },
  { icon: Setting, title: '任务管理', testid: 'admin-card-tasks' },
]

onMounted(async () => {
  await checkAuth()
  authReady.value = true
  if (!isAdmin.value) {
    router.push('/try')
  }
})

watch(isAdmin, (val) => {
  if (authReady.value && !val) router.push('/try')
})
</script>

<template>
  <div
    class="admin-page"
    data-testid="admin-page"
  >
    <h2 class="admin-title">
      管理后台
    </h2>
    <div class="admin-cards">
      <el-card
        v-for="card in adminCards"
        :key="card.title"
        class="admin-card"
        :data-testid="card.testid"
      >
        <template #header>
          <div class="admin-card-header">
            <el-icon :size="24">
              <component :is="card.icon" />
            </el-icon>
            <span>{{ card.title }}</span>
          </div>
        </template>
        <p class="admin-card-placeholder">
          具体管理功能将在后续迭代中实现
        </p>
      </el-card>
    </div>
    <el-button
      class="back-btn"
      text
      data-testid="back-btn"
      @click="router.push('/try')"
    >
      ← 返回主页
    </el-button>
  </div>
</template>

<style scoped>
.admin-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 40px 20px;
}

.admin-title {
  font-size: 24px;
  font-weight: 600;
  color: #1E3A5F;
  text-align: center;
  margin: 0 0 32px 0;
}

.admin-cards {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.admin-card {
  flex: 1;
  min-width: 280px;
  border: 1px dashed #CBD5E0;
  background: #F7FAFC;
  border-radius: 8px;
}

.admin-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
  color: #2c3e50;
}

.admin-card-placeholder {
  color: #718096;
  font-size: 14px;
  text-align: center;
  margin: 16px 0;
}

.back-btn {
  display: block;
  margin: 32px auto 0;
  color: #1E3A5F;
  font-size: 14px;
}
</style>
