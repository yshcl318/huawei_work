import request from './request'

/**
 * 考试管理 + 答题 + 阅卷模块 API
 * 对应契约：/exams、/exams/publish、/exams/{id}、/exams/{id}/enter、
 *          /exams/{id}/monitor、/exams/{id}/force-submit、/exams/{id}/extend-time、
 *          /exam-records/{id}/answer、/exam-records/{id}/submit、/exam-records/{id}/switch-screen、
 *          /exams/{id}/auto-mark、/answers/{id}/review、/exams/{id}/publish-score
 */

// ===== 考试管理 =====

// 查询考试列表（教师查发布考试 / 学生查可用考试）
export function getExamList(params) {
  return request.get('/exams', { params })
}

// 发布考试
export function publishExam(data) {
  return request.post('/exams/publish', data)
}

// 查询考试详情
export function getExamDetail(id) {
  return request.get(`/exams/${id}`)
}

// 学生进入考试，返回试卷与已答记录
export function enterExam(id) {
  return request.post(`/exams/${id}/enter`)
}

// 实时监控（在线人数、已交卷人数、答题进度）
export function monitorExam(id) {
  return request.get(`/exams/${id}/monitor`)
}

// 强制交卷（对指定学生）
export function forceSubmit(id, studentId) {
  return request.post(`/exams/${id}/force-submit`, { studentId })
}

// 延长考试时间
export function extendExamTime(id, extendMinutes) {
  return request.put(`/exams/${id}/extend-time`, { extendMinutes })
}

// ===== 答题模块 =====

// 答题暂存
export function saveAnswer(examRecordId, data) {
  return request.post(`/exam-records/${examRecordId}/answer`, data)
}

// 提交试卷
export function submitExam(examRecordId) {
  return request.post(`/exam-records/${examRecordId}/submit`)
}

// 切屏事件上报
export function reportSwitchScreen(examRecordId) {
  return request.post(`/exam-records/${examRecordId}/switch-screen`)
}

// ===== 阅卷管理 =====

// 自动阅卷
export function autoMarkExam(id) {
  return request.post(`/exams/${id}/auto-mark`)
}

// 填空题人工复核改分
export function reviewAnswer(id, data) {
  return request.put(`/answers/${id}/review`, data)
}

// 发布成绩
export function publishScore(id) {
  return request.post(`/exams/${id}/publish-score`)
}