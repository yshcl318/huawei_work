import request from './request'

/**
 * 题库管理模块 API
 * 对应契约：/question-banks、/question-banks/{id}、/questions、/questions/{id}、/questions/import
 */

// ===== 题库 =====

// 查询题库列表
export function getQuestionBanks() {
  return request.get('/question-banks')
}

// 新增题库
export function createQuestionBank(data) {
  return request.post('/question-banks', data)
}

// 删除题库
export function deleteQuestionBank(id) {
  return request.delete(`/question-banks/${id}`)
}

// ===== 题目 =====

// 查询题目列表（分页 + 题型/难度/知识点/关键字筛选）
export function getQuestionList(params) {
  return request.get('/questions', { params })
}

// 新增题目
export function createQuestion(data) {
  return request.post('/questions', data)
}

// 修改题目
export function updateQuestion(id, data) {
  return request.put(`/questions/${id}`, data)
}

// 删除题目（逻辑删除，被引用时禁止）
export function deleteQuestion(id) {
  return request.delete(`/questions/${id}`)
}

// 批量导入题目（Excel 上传）
export function importQuestions(file, bankId) {
  const formData = new FormData()
  formData.append('file', file)
  if (bankId) formData.append('bankId', bankId)
  return request.post('/questions/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}