<template>
  <div class="login-container">
    <div class="login-card">
      <div class="login-header">
        <h1>📈 量化策略监控</h1>
        <p>专业动量策略分析平台</p>
      </div>
      <el-form :model="form" @submit.prevent="handleLogin" class="login-form">
        <el-form-item>
          <el-input v-model="form.username" placeholder="用户名" size="large">
            <template #prefix>
              <el-icon><User /></el-icon>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item>
          <el-input v-model="form.password" type="password" placeholder="密码" size="large" show-password @keyup.enter="handleLogin">
            <template #prefix>
              <el-icon><Lock /></el-icon>
            </template>
          </el-input>
        </el-form-item>
        <el-button type="primary" size="large" :loading="loading" class="login-btn" @click="handleLogin">
          登 录
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const form = ref({ username: '', password: '' })
const loading = ref(false)

const handleLogin = async () => {
  if (!form.value.username || !form.value.password) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  loading.value = true
  
  // Create form data for Spring Security form login
  const formData = new FormData()
  formData.append('username', form.value.username)
  formData.append('password', form.value.password)

  try {
    // Note: We use raw axios here or configured one, but target is /login
    // Since vite proxy handles /login -> localhost:8080/login
    await axios.post('/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    })
    ElMessage.success('登录成功')
    router.push('/')
  } catch (error) {
    console.error(error)
    ElMessage.error('登录失败: 用户名或密码错误')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
.login-container {
  height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #2c3e50 0%, #4ca1af 100%);
}

.login-card {
  width: 400px;
  background: white;
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.2);
  text-align: center;
}

.login-header {
  margin-bottom: 30px;
  h1 {
    font-size: 24px;
    color: #333;
    margin: 0 0 10px;
  }
  p {
    color: #666;
    margin: 0;
    font-size: 14px;
  }
}

.login-btn {
  width: 100%;
  margin-top: 10px;
  font-weight: bold;
}
</style>
