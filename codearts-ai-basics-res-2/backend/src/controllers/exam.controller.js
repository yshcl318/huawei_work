// ============================================================
// 考试控制器（exam.controller.js）
// 考试管理 + 答题模块 + 阅卷模块（按 API 契约路径组织）
// ============================================================
import Joi from 'joi';
import examService from '../services/exam.service.js';
import scoreService from '../services/score.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

const publishExamSchema = Joi.object({
  paperId: Joi.number().integer().required(),
  name: Joi.string().required(),
  classIds: Joi.array().items(Joi.number().integer()).min(1).required(),
  startTime: Joi.string().required(),
  endTime: Joi.string().required(),
  durationMinutes: Joi.number().integer().min(1).required(),
  allowSwitchScreen: Joi.number().integer().valid(0, 1).default(1),
  maxSwitchCount: Joi.number().integer().min(1).default(3),
  randomOrder: Joi.number().integer().valid(0, 1).default(0),
});

/**
 * 查询考试列表
 * GET /exams
 */
export async function list(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({
      ...schemas.pagination,
      status: Joi.string().valid('NOT_STARTED', 'IN_PROGRESS', 'FINISHED'),
    }), '查询参数');
    const result = await examService.listExams({
      ...data,
      role: req.user.role,
      userId: req.user.userId,
      classId: req.user.classId || null,
    });
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 查询考试详情
 * GET /exams/:id
 */
export async function detail(req, res, next) {
  try {
    const exam = await examService.getExam(Number(req.params.id));
    return success(res, '操作成功', exam);
  } catch (err) { next(err); }
}

/**
 * 发布考试
 * POST /exams/publish
 */
export async function publish(req, res, next) {
  try {
    const data = validate(req.body, publishExamSchema, '发布考试参数');
    const result = await examService.publishExam(data, req.user.userId);
    return success(res, '发布成功', result);
  } catch (err) { next(err); }
}

/**
 * 进入考试
 * POST /exams/:id/enter
 */
export async function enter(req, res, next) {
  try {
    const result = await examService.enterExam(Number(req.params.id), req.user.userId);
    return success(res, '进入成功', result);
  } catch (err) { next(err); }
}

/**
 * 实时监控
 * GET /exams/:id/monitor
 */
export async function monitor(req, res, next) {
  try {
    const result = await examService.monitorExam(Number(req.params.id));
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 强制交卷
 * POST /exams/:id/force-submit
 */
export async function forceSubmit(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      studentId: Joi.number().integer().required(),
    }), '强制交卷参数');
    await examService.forceSubmit(Number(req.params.id), data.studentId);
    return success(res, '操作成功', null);
  } catch (err) { next(err); }
}

/**
 * 延长考试时间
 * PUT /exams/:id/extend-time
 */
export async function extendTime(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      extendMinutes: Joi.number().integer().min(1).required(),
    }), '延时参数');
    await examService.extendTime(Number(req.params.id), data.extendMinutes);
    return success(res, '操作成功', null);
  } catch (err) { next(err); }
}

// ---------- 答题模块 ----------

/**
 * 答题暂存
 * POST /exam-records/:examRecordId/answer
 */
export async function saveAnswer(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      questionId: Joi.number().integer().required(),
      studentAnswer: Joi.string().allow('').required(),
      remainingSeconds: Joi.number().integer().min(0),
    }), '答题参数');
    await examService.saveAnswer({
      examRecordId: Number(req.params.examRecordId),
      ...data,
    }, req.user.userId);
    return success(res, '暂存成功', null);
  } catch (err) { next(err); }
}

/**
 * 提交试卷
 * POST /exam-records/:examRecordId/submit
 */
export async function submit(req, res, next) {
  try {
    await examService.submitExam(Number(req.params.examRecordId), req.user.userId);
    return success(res, '提交成功', null);
  } catch (err) { next(err); }
}

/**
 * 切屏上报
 * POST /exam-records/:examRecordId/switch-screen
 */
export async function switchScreen(req, res, next) {
  try {
    const result = await examService.switchScreen(Number(req.params.examRecordId), req.user.userId);
    return success(res, '上报成功', result);
  } catch (err) { next(err); }
}

// ---------- 阅卷模块 ----------

/**
 * 自动阅卷
 * POST /exams/:id/auto-mark
 */
export async function autoMark(req, res, next) {
  try {
    const result = await scoreService.autoMark(Number(req.params.id));
    return success(res, '阅卷完成', result);
  } catch (err) { next(err); }
}

/**
 * 填空题人工复核
 * PUT /answers/:id/review
 */
export async function reviewAnswer(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      score: schemas.score.required(),
      isCorrect: Joi.number().integer().valid(0, 1).required(),
    }), '复核参数');
    await scoreService.reviewAnswer(Number(req.params.id), data, req.user.userId);
    return success(res, '复核成功', null);
  } catch (err) { next(err); }
}

/**
 * 发布成绩
 * POST /exams/:id/publish-score
 */
export async function publishScore(req, res, next) {
  try {
    await scoreService.publishScore(Number(req.params.id));
    return success(res, '发布成功', null);
  } catch (err) { next(err); }
}

export default {
  list, detail, publish, enter, monitor, forceSubmit, extendTime,
  saveAnswer, submit, switchScreen,
  autoMark, reviewAnswer, publishScore,
};