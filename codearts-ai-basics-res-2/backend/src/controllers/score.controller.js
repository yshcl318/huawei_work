// ============================================================
// 成绩统计与学生成绩控制器（score.controller.js）
// ============================================================
import Joi from 'joi';
import scoreService from '../services/score.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

// ---------- 成绩统计（教师） ----------

/**
 * 成绩列表
 * GET /exams/:id/scores
 */
export async function listScores(req, res, next) {
  try {
    const result = await scoreService.listScores(Number(req.params.id));
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 成绩分布统计
 * GET /exams/:id/score-distribution
 */
export async function scoreDistribution(req, res, next) {
  try {
    const result = await scoreService.scoreDistribution(Number(req.params.id));
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 班级对比分析
 * GET /exams/:id/class-comparison
 */
export async function classComparison(req, res, next) {
  try {
    const result = await scoreService.classComparison(Number(req.params.id));
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 知识点掌握分析
 * GET /exams/:id/knowledge-analysis
 */
export async function knowledgeAnalysis(req, res, next) {
  try {
    const result = await scoreService.knowledgeAnalysis(Number(req.params.id));
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 成绩导出
 * GET /exams/:id/scores/export
 * 简化实现：返回 CSV 格式文本
 */
export async function exportScores(req, res, next) {
  try {
    const scores = await scoreService.listScores(Number(req.params.id));
    // 构造 CSV
    const header = ['排名', '学号', '姓名', '班级', '总分', '客观题得分', '主观题得分'];
    const rows = scores.map((s) => [
      s.rank_in_exam || '',
      s.user_no || '',
      s.real_name || '',
      s.class_name || '',
      s.total_score,
      s.objective_score,
      s.subjective_score,
    ].join(','));
    const csv = '\ufeff' + [header.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=scores_${req.params.id}.csv`);
    return res.send(csv);
  } catch (err) { next(err); }
}

// ---------- 学生成绩查询 ----------

/**
 * 我的成绩列表
 * GET /my/scores
 */
export async function myScores(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({ ...schemas.pagination }), '查询参数');
    const result = await scoreService.myScores({ ...data, studentId: req.user.userId });
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 成绩详情查询
 * GET /my/scores/:examId
 */
export async function myScoreDetail(req, res, next) {
  try {
    const result = await scoreService.myScoreDetail(Number(req.params.examId), req.user.userId);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 考试记录列表
 * GET /my/exam-records
 */
export async function myExamRecords(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({ ...schemas.pagination }), '查询参数');
    const result = await scoreService.myExamRecords({ ...data, studentId: req.user.userId });
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 答卷回顾
 * GET /my/exam-records/:examId/review
 */
export async function myReview(req, res, next) {
  try {
    const result = await scoreService.myReview(Number(req.params.examId), req.user.userId);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

export default {
  listScores, scoreDistribution, classComparison, knowledgeAnalysis, exportScores,
  myScores, myScoreDetail, myExamRecords, myReview,
};