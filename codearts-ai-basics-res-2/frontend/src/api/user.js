import request from './request'

/**
 * 用户管理模块 API
 * 对应契约：/users、/users/{id}、/users/import、/users/{id}/reset-password
 */

// 查询用户列表（分页 + 角色/姓名/工号筛选）
export function getUserList(params) {
  return request.get('/users', { params })
}

// 新增用户
export function createUser(data) {
  return request.post('/users', data)
}

// 查询用户详情
export function getUserDetail(id) {
  return request.get(`/users/${id}`)
}

// 修改用户
export function updateUser(id, data) {
  return request.put(`/users/${id}`, data)
}

// 删除用户（逻辑删除）
export function deleteUser(id) {
  return request.delete(`/users/${id}`)
}

// 批量导入用户（Excel 上传）
export function importUsers(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/users/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

// 重置用户密码为默认值
export function resetPassword(id) {
  return request.put(`/users/${id}/reset-password`)
}