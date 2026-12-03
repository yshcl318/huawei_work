import request from './request'

/**
 * 试卷管理模块 API
 * 对应契约：/papers、/papers/manual、/papers/random、/papers/{id}
 */

// 查询试卷列表（分页）
export function getPaperList(params) {
  return request.get('/papers', { params })
}

// 手工组卷
export function createManualPaper(data) {
  return request.post('/papers/manual', data)
}

// 随机组卷
export function createRandomPaper(data) {
  return request.post('/papers/random', data)
}

// 查询试卷详情
export function getPaperDetail(id) {
  return request.get(`/papers/${id}`)
}

// 修改试卷
export function updatePaper(id, data) {
  return request.put(`/papers/${id}`, data)
}

// 删除试卷
export function deletePaper(id) {
  return request.delete(`/papers/${id}`)
}