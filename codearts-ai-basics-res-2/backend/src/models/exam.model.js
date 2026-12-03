// ============================================================
// 考试数据模型层（exam.model.js）
// 封装 exams / exam_classes / exam_records / answers 表的参数化 SQL 查询
// ============================================================
import { query, queryOne, insert, update, getConnection } from '../config/database.js';

// ---------- 考试 ----------

/**
 * 分页查询考试列表
 * @param {object} opts - { page, pageSize, status, creatorId, studentClassId }
 */
export async function findExams({ page, pageSize, status, creatorId, studentClassId }) {
  const where = ['1=1'];
  const params = [];
  let joinSql = '';
  let distinct = '';

  if (creatorId) { where.push('e.creator_id = ?'); params.push(creatorId); }
  if (status) { where.push('e.status = ?'); params.push(status); }
  // 学生视角：按所在班级过滤
  if (studentClassId) {
    distinct = 'DISTINCT';
    joinSql = 'JOIN exam_classes ec ON e.id = ec.exam_id';
    where.push('ec.class_id = ?'); params.push(studentClassId);
  }

  const whereSql = where.join(' AND ');
  const offset = (page - 1) * pageSize;

  const total = (await queryOne(
    `SELECT COUNT(*) AS c FROM (SELECT ${distinct} e.id FROM exams e ${joinSql} WHERE ${whereSql}) t`,
    params,
  ))?.c || 0;
  const list = await query(
    `SELECT ${distinct} e.id, e.paper_id, e.name, e.start_time, e.end_time, e.duration_minutes,
            e.allow_switch_screen, e.max_switch_count, e.random_order, e.status, e.creator_id, e.created_at
     FROM exams e ${joinSql}
     WHERE ${whereSql}
     ORDER BY e.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { list, total };
}

/**
 * 查询考试详情
 */
export async function findExamById(id) {
  const exam = await queryOne(
    `SELECT id, paper_id, name, start_time, end_time, duration_minutes,
            allow_switch_screen, max_switch_count, random_order, status, creator_id, created_at
     FROM exams WHERE id = ?`,
    [id],
  );
  if (!exam) return null;
  exam.classIds = (await query(
    `SELECT class_id FROM exam_classes WHERE exam_id = ?`, [id],
  )).map((r) => r.class_id);
  return exam;
}

/**
 * 创建考试（含班级关联），使用事务保证原子性
 * @returns {number} 考试ID
 */
export async function createExam({ paperId, name, startTime, endTime, durationMinutes, allowSwitchScreen, maxSwitchCount, randomOrder, creatorId, classIds }) {
  const conn = await getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.execute(
      `INSERT INTO exams (paper_id, name, start_time, end_time, duration_minutes,
         allow_switch_screen, max_switch_count, random_order, status, creator_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'NOT_STARTED', ?)`,
      [paperId, name, startTime, endTime, durationMinutes,
        allowSwitchScreen ?? 1, maxSwitchCount ?? 3, randomOrder ?? 0, creatorId],
    );
    const examId = r.insertId;
    for (const classId of classIds) {
      await conn.execute(
        `INSERT INTO exam_classes (exam_id, class_id) VALUES (?, ?)`,
        [examId, classId],
      );
    }
    await conn.commit();
    return examId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 延长考试结束时间
 */
export async function extendEndTime(id, extendMinutes) {
  return await update(
    `UPDATE exams SET end_time = DATE_ADD(end_time, INTERVAL ? MINUTE) WHERE id = ?`,
    [extendMinutes, id],
  );
}

/**
 * 更新考试状态
 */
export async function updateExamStatus(id, status) {
  return await update(`UPDATE exams SET status = ? WHERE id = ?`, [status, id]);
}

// ---------- 考试记录（答卷） ----------

/**
 * 查询学生的考试记录（断点续考判断）
 */
export async function findExamRecord(examId, studentId) {
  return await queryOne(
    `SELECT id, exam_id, student_id, start_time, submit_time, status, switch_count, remaining_seconds
     FROM exam_records WHERE exam_id = ? AND student_id = ?`,
    [examId, studentId],
  );
}

/**
 * 创建考试记录（学生进入考试）
 */
export async function createExamRecord({ examId, studentId, remainingSeconds }) {
  return await insert(
    `INSERT INTO exam_records (exam_id, student_id, start_time, status, remaining_seconds)
     VALUES (?, ?, NOW(), 'IN_PROGRESS', ?)`,
    [examId, studentId, remainingSeconds],
  );
}

/**
 * 更新剩余秒数（断点续考/暂存）
 */
export async function updateRemainingSeconds(id, remainingSeconds) {
  return await update(`UPDATE exam_records SET remaining_seconds = ? WHERE id = ?`, [remainingSeconds, id]);
}

/**
 * 切屏次数 +1
 * @returns {number} 更新后的切屏次数
 */
export async function incrementSwitchCount(id) {
  await update(`UPDATE exam_records SET switch_count = switch_count + 1 WHERE id = ?`, [id]);
  const row = await queryOne(`SELECT switch_count FROM exam_records WHERE id = ?`, [id]);
  return row?.switch_count || 0;
}

/**
 * 提交试卷
 */
export async function submitExamRecord(id) {
  return await update(
    `UPDATE exam_records SET submit_time = NOW(), status = 'SUBMITTED' WHERE id = ? AND status = 'IN_PROGRESS'`,
    [id],
  );
}

/**
 * 标记答卷已阅卷
 */
export async function markExamRecord(id) {
  return await update(`UPDATE exam_records SET status = 'MARKED' WHERE id = ?`, [id]);
}

/**
 * 查询某考试所有已提交答卷
 */
export async function findSubmittedRecords(examId) {
  return await query(
    `SELECT id, exam_id, student_id, start_time, submit_time, status, switch_count
     FROM exam_records WHERE exam_id = ? AND status IN ('SUBMITTED','MARKED')`,
    [examId],
  );
}

/**
 * 查询某学生的所有考试记录（学生视角）
 */
export async function findStudentRecords({ studentId, page, pageSize }) {
  const offset = (page - 1) * pageSize;
  const total = (await queryOne(
    `SELECT COUNT(*) AS c FROM exam_records WHERE student_id = ?`, [studentId],
  ))?.c || 0;
  const list = await query(
    `SELECT er.id, er.exam_id, er.status, er.start_time, er.submit_time, er.switch_count,
            e.name AS exam_name, e.start_time AS exam_start_time
     FROM exam_records er JOIN exams e ON er.exam_id = e.id
     WHERE er.student_id = ?
     ORDER BY er.id DESC LIMIT ? OFFSET ?`,
    [studentId, pageSize, offset],
  );
  return { list, total };
}

// ---------- 答题明细 ----------

/**
 * 查询某答卷的所有答题明细
 */
export async function findAnswersByRecord(examRecordId) {
  return await query(
    `SELECT a.id, a.exam_record_id, a.question_id, a.student_answer, a.is_correct, a.score,
            a.review_status, a.reviewed_by
     FROM answers a WHERE a.exam_record_id = ?`,
    [examRecordId],
  );
}

/**
 * 暂存/更新学生答案（UPSERT）
 */
export async function upsertAnswer({ examRecordId, questionId, studentAnswer }) {
  // 利用唯一约束 uk_record_question，存在则更新，否则插入
  const exist = await queryOne(
    `SELECT id FROM answers WHERE exam_record_id = ? AND question_id = ?`,
    [examRecordId, questionId],
  );
  if (exist) {
    return await update(
      `UPDATE answers SET student_answer = ?, review_status = 'PENDING', is_correct = NULL, score = NULL
       WHERE id = ?`,
      [studentAnswer, exist.id],
    );
  }
  return await insert(
    `INSERT INTO answers (exam_record_id, question_id, student_answer, review_status)
     VALUES (?, ?, ?, 'PENDING')`,
    [examRecordId, questionId, studentAnswer],
  );
}

/**
 * 更新答题判分（自动阅卷）
 */
export async function updateAnswerScore(id, { isCorrect, score, reviewStatus }) {
  return await update(
    `UPDATE answers SET is_correct = ?, score = ?, review_status = ? WHERE id = ?`,
    [isCorrect, score, reviewStatus, id],
  );
}

/**
 * 人工复核填空题
 */
export async function reviewAnswer(id, { score, isCorrect, reviewedBy }) {
  return await update(
    `UPDATE answers SET score = ?, is_correct = ?, review_status = 'REVIEWED', reviewed_by = ?
     WHERE id = ?`,
    [score, isCorrect, reviewedBy, id],
  );
}

/**
 * 查询某答卷待复核的填空题
 */
export async function findWaitReviewAnswers(examId) {
  return await query(
    `SELECT a.id, a.exam_record_id, a.question_id, a.student_answer, q.content, q.answer, q.score AS full_score
     FROM answers a
     JOIN exam_records er ON a.exam_record_id = er.id
     JOIN questions q ON a.question_id = q.id
     WHERE er.exam_id = ? AND a.review_status = 'WAIT_REVIEW'`,
    [examId],
  );
}

// ---------- 监控统计 ----------

/**
 * 考试实时监控统计
 */
export async function monitorExam(examId) {
  const total = (await queryOne(
    `SELECT COUNT(*) AS c FROM exam_records WHERE exam_id = ?`, [examId],
  ))?.c || 0;
  const online = (await queryOne(
    `SELECT COUNT(*) AS c FROM exam_records WHERE exam_id = ? AND status = 'IN_PROGRESS'`, [examId],
  ))?.c || 0;
  const submitted = (await queryOne(
    `SELECT COUNT(*) AS c FROM exam_records WHERE exam_id = ? AND status IN ('SUBMITTED','MARKED')`, [examId],
  ))?.c || 0;
  return { onlineCount: online, submittedCount: submitted, totalCount: total };
}

export default {
  findExams, findExamById, createExam, extendEndTime, updateExamStatus,
  findExamRecord, createExamRecord, updateRemainingSeconds, incrementSwitchCount,
  submitExamRecord, markExamRecord, findSubmittedRecords, findStudentRecords,
  findAnswersByRecord, upsertAnswer, updateAnswerScore, reviewAnswer, findWaitReviewAnswers,
  monitorExam,
};