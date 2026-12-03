import request from './request'
import { downloadBlob } from '../utils'

/**
 * 成绩统计 + 学生成绩查询模块 API
 * 对应契约：/exams/{id}/scores、/exams/{id}/score-distribution、/exams/{id}/class-comparison、
 *          /exams/{id}/knowledge-analysis、/exams/{id}/scores/export、
 *          /my/scores、/my/scores/{examId}、/my/exam-records、/my/exam-records/{examId}/review
 */

// ===== 成绩统计（教师） =====

// 成绩列表（某场考试所有学生成绩明细）
export function getScoreList(examId) {
  return request.get(`/exams/${examId}/scores`)
}

// 成绩分布统计（分数段、平均分、最高/最低、及格率）
export function getScoreDistribution(examId) {
  return request.get(`/exams/${examId}/score-distribution`)
}

// 班级对比分析
export function getClassComparison(examId) {
  return request.get(`/exams/${examId}/class-comparison`)
}

// 知识点掌握分析
export function getKnowledgeAnalysis(examId) {
  return request.get(`/exams/${examId}/knowledge-analysis`)
}

// 成绩导出（Excel 二进制流）
export async function exportScores(examId, filename = '成绩明细.xlsx') {
  const res = await request.get(`/exams/${examId}/scores/export`, {
    responseType: 'blob'
  })
  downloadBlob(res.data, filename)
}

// ===== 学生成绩查询 =====

// 我的成绩列表（分页）
export function getMyScores(params) {
  return request.get('/my/scores', { params })
}

// 成绩详情（得分与逐题对错）
export function getMyScoreDetail(examId) {
  return request.get(`/my/scores/${examId}`)
}

// 考试记录列表（分页）
export function getMyExamRecords(params) {
  return request.get('/my/exam-records', { params })
}

// 答卷回顾（完整答卷与标准答案对照）
export function getMyExamReview(examId) {
  return request.get(`/my/exam-records/${examId}/review`)
}