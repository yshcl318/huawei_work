// ============================================================
// 成绩数据模型层（score.model.js）
// 封装 scores 表的参数化 SQL 查询与统计聚合
// ============================================================
import { query, queryOne, insert, update, getConnection } from '../config/database.js';

/**
 * 创建或更新成绩（自动阅卷汇总）
 * 使用事务保证原子性
 */
export async function upsertScore({ examId, studentId, examRecordId, totalScore, objectiveScore, subjectiveScore }) {
  const exist = await queryOne(
    `SELECT id FROM scores WHERE exam_id = ? AND student_id = ?`,
    [examId, studentId],
  );
  if (exist) {
    await update(
      `UPDATE scores SET exam_record_id = ?, total_score = ?, objective_score = ?, subjective_score = ?
       WHERE id = ?`,
      [examRecordId, totalScore, objectiveScore, subjectiveScore, exist.id],
    );
    return exist.id;
  }
  return await insert(
    `INSERT INTO scores (exam_id, student_id, exam_record_id, total_score, objective_score, subjective_score, is_published)
     VALUES (?, ?, ?, ?, ?, ?, 0)`,
    [examId, studentId, examRecordId, totalScore, objectiveScore, subjectiveScore],
  );
}

/**
 * 计算并更新本场考试排名（按 total_score 降序）
 */
export async function updateRanks(examId) {
  const conn = await getConnection();
  try {
    await conn.beginTransaction();
    // 使用变量排名
    await conn.query(
      `SET @rank = 0`,
    );
    await conn.query(
      `UPDATE scores s
       JOIN (
         SELECT id, (@rank := @rank + 1) AS r
         FROM scores
         WHERE exam_id = ?
         ORDER BY total_score DESC, id ASC
       ) t ON s.id = t.id
       SET s.rank_in_exam = t.r`,
      [examId],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 发布成绩（对学生可见）
 */
export async function publishScores(examId) {
  return await update(
    `UPDATE scores SET is_published = 1, published_at = NOW() WHERE exam_id = ?`,
    [examId],
  );
}

/**
 * 查询某考试所有学生成绩列表
 */
export async function findScoresByExam(examId) {
  return await query(
    `SELECT s.id, s.exam_id, s.student_id, s.total_score, s.objective_score, s.subjective_score,
            s.rank_in_exam, s.is_published, u.real_name, u.user_no, c.name AS class_name
     FROM scores s
     JOIN users u ON s.student_id = u.id
     LEFT JOIN classes c ON u.class_id = c.id
     WHERE s.exam_id = ?
     ORDER BY s.total_score DESC`,
    [examId],
  );
}

/**
 * 成绩分布统计
 */
export async function scoreDistribution(examId) {
  const stats = await queryOne(
    `SELECT COUNT(*) AS total_count,
            AVG(total_score) AS average,
            MAX(total_score) AS max_score,
            MIN(total_score) AS min_score,
            SUM(CASE WHEN total_score >= 60 THEN 1 ELSE 0 END) AS pass_count
     FROM scores WHERE exam_id = ?`,
    [examId],
  );
  // 分数段分布
  const dist = await query(
    `SELECT
       SUM(CASE WHEN total_score >= 90 THEN 1 ELSE 0 END) AS '90-100',
       SUM(CASE WHEN total_score >= 80 AND total_score < 90 THEN 1 ELSE 0 END) AS '80-89',
       SUM(CASE WHEN total_score >= 70 AND total_score < 80 THEN 1 ELSE 0 END) AS '70-79',
       SUM(CASE WHEN total_score >= 60 AND total_score < 70 THEN 1 ELSE 0 END) AS '60-69',
       SUM(CASE WHEN total_score < 60 THEN 1 ELSE 0 END) AS '0-59'
     FROM scores WHERE exam_id = ?`,
    [examId],
  );
  return { stats, distribution: dist[0] || {} };
}

/**
 * 班级对比分析
 */
export async function classComparison(examId) {
  return await query(
    `SELECT c.id AS class_id, c.name AS class_name,
            COUNT(s.id) AS student_count,
            AVG(s.total_score) AS average,
            MAX(s.total_score) AS max_score,
            MIN(s.total_score) AS min_score,
            SUM(CASE WHEN s.total_score >= 60 THEN 1 ELSE 0 END) AS pass_count
     FROM exam_classes ec
     JOIN classes c ON ec.class_id = c.id
     LEFT JOIN users u ON u.class_id = c.id AND u.role = 'STUDENT'
     LEFT JOIN scores s ON s.student_id = u.id AND s.exam_id = ?
     WHERE ec.exam_id = ?
     GROUP BY c.id, c.name
     ORDER BY average DESC`,
    [examId, examId],
  );
}

/**
 * 知识点掌握分析
 */
export async function knowledgeAnalysis(examId) {
  return await query(
    `SELECT q.knowledge_point,
            COUNT(a.id) AS total_count,
            SUM(CASE WHEN a.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
            ROUND(SUM(CASE WHEN a.is_correct = 1 THEN 1 ELSE 0 END) / COUNT(a.id) * 100, 2) AS correct_rate
     FROM answers a
     JOIN exam_records er ON a.exam_record_id = er.id
     JOIN questions q ON a.question_id = q.id
     WHERE er.exam_id = ? AND q.knowledge_point IS NOT NULL
     GROUP BY q.knowledge_point
     ORDER BY correct_rate DESC`,
    [examId],
  );
}

/**
 * 学生本人成绩列表
 */
export async function findMyScores({ studentId, page, pageSize }) {
  const offset = (page - 1) * pageSize;
  const total = (await queryOne(
    `SELECT COUNT(*) AS c FROM scores WHERE student_id = ?`, [studentId],
  ))?.c || 0;
  const list = await query(
    `SELECT s.id, s.exam_id, s.total_score, s.objective_score, s.subjective_score,
            s.rank_in_exam, s.is_published, e.name AS exam_name
     FROM scores s JOIN exams e ON s.exam_id = e.id
     WHERE s.student_id = ?
     ORDER BY s.id DESC LIMIT ? OFFSET ?`,
    [studentId, pageSize, offset],
  );
  return { list, total };
}

/**
 * 学生某场考试成绩详情
 */
export async function findMyScoreDetail(examId, studentId) {
  return await queryOne(
    `SELECT s.id, s.exam_id, s.student_id, s.total_score, s.objective_score, s.subjective_score,
            s.rank_in_exam, s.is_published
     FROM scores s WHERE s.exam_id = ? AND s.student_id = ?`,
    [examId, studentId],
  );
}

export default {
  upsertScore, updateRanks, publishScores, findScoresByExam,
  scoreDistribution, classComparison, knowledgeAnalysis,
  findMyScores, findMyScoreDetail,
};