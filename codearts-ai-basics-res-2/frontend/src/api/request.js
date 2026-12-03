import axios from 'axios'
import { message } from 'antd'
import { storage } from '../utils'

/**
 * Axios 实例封装
 * - baseURL: /api（由 Vite 代理转发到后端）
 * - 请求拦截器：自动注入 JWT token
 * - 响应拦截器：统一处理业务码、401 跳转登录、错误提示
 */
const request = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
})

// 请求拦截器：自动携带 token
request.interceptors.request.use(
  (config) => {
    const token = storage.get('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器：统一处理业务码与错误
request.interceptors.response.use(
  (response) => {
    const res = response.data
    // 二进制流（文件下载）直接返回
    if (response.config.responseType === 'blob') {
      return response
    }
    // 统一响应格式 { code, message, data }
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code === 0) {
        return res.data
      }
      // 业务错误
      message.error(res.message || '请求失败')
      // 401 未认证：清除登录态并跳转登录页
      if (res.code === 40101) {
        storage.remove('token')
        storage.remove('user')
        redirectToLogin()
      }
      return Promise.reject(new Error(res.message || '请求失败'))
    }
    return res
  },
  (error) => {
    const status = error.response?.status
    if (status === 401) {
      storage.remove('token')
      storage.remove('user')
      redirectToLogin()
      message.error('登录已失效，请重新登录')
    } else if (status === 403) {
      message.error('无权限访问该资源')
    } else if (status === 500) {
      message.error('服务器内部错误')
    } else {
      message.error(error.response?.data?.message || error.message || '网络异常')
    }
    return Promise.reject(error)
  }
)

function redirectToLogin() {
  // 避免在登录页重复跳转
  if (window.location.pathname !== '/login') {
    window.location.href = '/login'
  }
}

export default request