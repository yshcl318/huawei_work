// ============================================================
// 考试业务逻辑层（exam.service.js）
// 考试发布、进入考试、答题暂存、提交、切屏、监控、强制交卷、延时
// ============================================================
import examModel from '../models/exam.model.js';
import paperModel from '../models/paper.model.js';
import questionModel from '../models/question.model.js';
import scoreModel from '../models/score.model.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 查询考试列表（教师/学生视角）
 */
export async function listExams({ page, pageSize, status, role, userId, classId }) {
  const opts = { page, pageSize, status };
  if (role === 'TEACHER') opts.creatorId = userId;
  if (role === 'STUDENT') opts.studentClassId = classId;
  return await examModel.findExams(opts);
}

/**
 * 查询考试详情
 */
export async function getExam(id) {
  const exam = await examModel.findExamById(id);
  if (!exam) throw new BizError(ErrorCode.NOT_FOUND, '考试不存在', 404);
  return exam;
}

/**
 * 发布考试
 */
export async function publishExam({ paperId, name, classIds, startTime, endTime, durationMinutes, allowSwitchScreen, maxSwitchCount, randomOrder }, creatorId) {
  // 校验试卷存在
  const paper = await paperModel.findPaperBasic(paperId);
  if (!paper) throw new BizError(ErrorCode.NOT_FOUND, '试卷不存在', 404);
  // 校验时间合法性
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (start >= end) throw new BizError(ErrorCode.BAD_REQUEST, '开始时间必须早于结束时间');
  if (durationMinutes <= 0) throw new BizError(ErrorCode.BAD_REQUEST, '考试时长必须大于0');
  if (!classIds || classIds.length === 0) throw new BizError(ErrorCode.BAD_REQUEST, '请选择适用班级');

  const examId = await examModel.createExam({
    paperId, name, startTime, endTime, durationMinutes,
    allowSwitchScreen, maxSwitchCount, randomOrder, creatorId, classIds,
  });
  // 标记试卷已发布
  await paperModel.markPublished(paperId);
  logger.info(`发布考试: ${name}, examId=${examId}`);
  return { examId };
}

/**
 * 学生进入考试
 * - 校验时间、班级、未交卷
 * - 创建或恢复考试记录（断点续考）
 * - 返回试卷题目与已答记录
 */
export async function enterExam(examId, studentId) {
  const exam = await examModel.findExamById(examId);
  if (!exam) throw new BizError(ErrorCode.NOT_FOUND, '考试不存在', 404);

  const now = new Date();
  const start = new Date(exam.start_time);
  const end = new Date(exam.end_time);
  if (now < start) throw new BizError(ErrorCode.FORBIDDEN, '考试尚未开始', 403);
  if (now > end) throw new BizError(ErrorCode.FORBIDDEN, '考试已结束', 403);

  // 查询/创建考试记录
  let record = await examModel.findExamRecord(examId, studentId);
  if (record && record.status === 'SUBMITTED') {
    throw new BizError(ErrorCode.CONFLICT, '您已交卷，无法再次进入', 409);
  }
  if (!record) {
    const remainingSeconds = exam.duration_minutes * 60;
    const recordId = await examModel.createExamRecord({ examId, studentId, remainingSeconds });
    record = await examModel.findExamRecord(examId, studentId);
    record.id = recordId;
  }

  // 获取试卷题目
  const paper = await paperModel.findPaperById(exam.paper_id);
  const questions = (paper?.questions || []).map((q) => ({
    questionId: q.question_id,
    type: q.type,
    content: q.content,
    options: typeof q.options === 'string' ? safeJsonParse(q.options) : q.options,
    score: q.score,
    difficulty: q.difficulty,
    knowledgePoint: q.knowledge_point,
  }));

  // 随机乱序
  if (exam.random_order) {
    questions.sort(() => Math.random() - 0.5);
  }

  // 已答记录映射
  const answers = await examModel.findAnswersByRecord(record.id);
  const answeredMap = {};
  for (const a of answers) {
    answeredMap[a.question_id] = a.student_answer;
  }

  return {
    examRecordId: record.id,
    remainingSeconds: record.remaining_seconds,
    durationMinutes: exam.duration_minutes,
    questions,
    answeredMap,
  };
}

function safeJsonParse(s) { try { return JSON.parse(s); } catch { return s; } }

/**
 * 答题暂存
 */
export async function saveAnswer({ examRecordId, questionId, studentAnswer, remainingSeconds }, studentId) {
  // 校验答卷属于该学生且进行中
  const record = await getOwnedRecord(examRecordId, studentId);
  if (record.status !== 'IN_PROGRESS') {
    throw new BizError(ErrorCode.CONFLICT, '答卷已提交，无法继续作答', 409);
  }
  await examModel.upsertAnswer({ examRecordId, questionId, studentAnswer });
  if (remainingSeconds != null) {
    await examModel.updateRemainingSeconds(examRecordId, remainingSeconds);
  }
}

/**
 * 提交试卷
 */
export async function submitExam(examRecordId, studentId) {
  const record = await getOwnedRecord(examRecordId, studentId);
  if (record.status !== 'IN_PROGRESS') {
    throw new BizError(ErrorCode.CONFLICT, '答卷已提交', 409);
  }
  await examModel.submitExamRecord(examRecordId);
  logger.info(`学生交卷: examRecordId=${examRecordId}`);
}

/**
 * 切屏上报
 * @returns {{ switchCount, shouldForceSubmit }}
 */
export async function switchScreen(examRecordId, studentId) {
  const record = await getOwnedRecord(examRecordId, studentId);
  if (record.status !== 'IN_PROGRESS') {
    return { switchCount: record.switch_count, shouldForceSubmit: false };
  }
  const switchCount = await examModel.incrementSwitchCount(examRecordId);
  // 查询考试阈值
  const exam = await examModel.findExamById(record.exam_id);
  const shouldForceSubmit = exam.allow_switch_screen === 0 || switchCount >= exam.max_switch_count;
  if (shouldForceSubmit) {
    await examModel.submitExamRecord(examRecordId);
    logger.warn(`切屏超阈值强制交卷: examRecordId=${examRecordId}, count=${switchCount}`);
  }
  return { switchCount, shouldForceSubmit };
}

/**
 * 实时监控
 */
export async function monitorExam(examId) {
  return await examModel.monitorExam(examId);
}

/**
 * 强制交卷（教师）
 */
export async function forceSubmit(examId, studentId) {
  const record = await examModel.findExamRecord(examId, studentId);
  if (!record) throw new BizError(ErrorCode.NOT_FOUND, '该学生未参加此考试', 404);
  if (record.status === 'IN_PROGRESS') {
    await examModel.submitExamRecord(record.id);
    logger.info(`教师强制交卷: examId=${examId}, studentId=${studentId}`);
  }
}

/**
 * 延长考试时间
 */
export async function extendTime(examId, extendMinutes) {
  if (extendMinutes <= 0) throw new BizError(ErrorCode.BAD_REQUEST, '延长分钟数必须大于0');
  await examModel.extendEndTime(examId, extendMinutes);
  logger.info(`延长考试时间: examId=${examId}, +${extendMinutes}分钟`);
}

/**
 * 获取属于指定学生的答卷记录（数据级权限校验）
 */
async function getOwnedRecord(examRecordId, studentId) {
  // 通过 exam_record_id 查询并校验 student_id
  const records = await examModel.findStudentRecords({ studentId, page: 1, pageSize: 9999 });
  const found = records.list.find((r) => r.id === Number(examRecordId));
  if (!found) {
    // 直接查库校验
    const { queryOne } = await import('../config/database.js');
    const row = await queryOne(
      `SELECT id, exam_id, student_id, status, switch_count, remaining_seconds FROM exam_records WHERE id = ?`,
      [examRecordId],
    );
    if (!row) throw new BizError(ErrorCode.NOT_FOUND, '答卷不存在', 404);
    if (row.student_id !== studentId) throw new BizError(ErrorCode.FORBIDDEN, '无权操作此答卷', 403);
    return row;
  }
  // 取完整记录
  const { queryOne } = await import('../config/database.js');
  const row = await queryOne(
    `SELECT id, exam_id, student_id, status, switch_count, remaining_seconds FROM exam_records WHERE id = ?`,
    [examRecordId],
  );
  return row;
}

export default {
  listExams, getExam, publishExam, enterExam, saveAnswer, submitExam,
  switchScreen, monitorExam, forceSubmit, extendTime,
};