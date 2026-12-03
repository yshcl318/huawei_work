import request from './request'

/**
 * 认证模块 API
 * 对应契约：/auth/login、/auth/logout、/auth/change-password、/auth/profile
 */

// 用户登录
export function login(data) {
  return request.post('/auth/login', data)
}

// 退出登录
export function logout() {
  return request.post('/auth/logout')
}

// 修改密码
export function changePassword(data) {
  return request.put('/auth/change-password', data)
}

// 获取当前登录用户信息
export function getProfile() {
  return request.get('/auth/profile')
}