import axios from 'axios'
import { ElMessage } from 'element-plus'
import router from '../router'

const service = axios.create({
  baseURL: '/api', // Proxy will handle this
  timeout: 10000,
  withCredentials: true // Important for cookies
})

// Request interceptor
service.interceptors.request.use(
  config => {
    // Add token if you have one, currently using cookies/session
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// Response interceptor
service.interceptors.response.use(
  response => {
    return response
  },
  error => {
    if (error.response) {
      if (error.response.status === 401 || error.response.status === 403) {
        // Redirect to login if unauthorized
        if (router.currentRoute.value.path !== '/login') {
            router.push('/login')
        }
      } else {
        ElMessage.error(error.response.data?.message || '请求失败')
      }
    } else {
      ElMessage.error('网络错误')
    }
    return Promise.reject(error)
  }
)

export default service
