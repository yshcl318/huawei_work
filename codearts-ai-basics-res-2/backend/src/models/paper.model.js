// ============================================================
// 试卷数据模型层（paper.model.js）
// 封装 papers / paper_questions 表的参数化 SQL 查询
// ============================================================
import { query, queryOne, insert, update } from '../config/database.js';

/**
 * 分页查询试卷列表（教师本人）
 */
export async function findPapers({ page, pageSize, creatorId }) {
  const where = ['1=1'];
  const params = [];
  if (creatorId) { where.push('creator_id = ?'); params.push(creatorId); }
  const whereSql = where.join(' AND ');
  const offset = (page - 1) * pageSize;

  const total = (await queryOne(`SELECT COUNT(*) AS c FROM papers WHERE ${whereSql}`, params))?.c || 0;
  const list = await query(
    `SELECT id, name, total_score, build_mode, creator_id, is_published, created_at, updated_at
     FROM papers WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { list, total };
}

/**
 * 查询试卷详情（含题目列表）
 */
export async function findPaperById(id) {
  const paper = await queryOne(
    `SELECT id, name, total_score, build_mode, creator_id, is_published, created_at
     FROM papers WHERE id = ?`,
    [id],
  );
  if (!paper) return null;
  const questions = await query(
    `SELECT pq.id AS pq_id, pq.question_id, pq.score, pq.sort_order,
            q.type, q.content, q.options, q.answer, q.difficulty, q.knowledge_point
     FROM paper_questions pq
     JOIN questions q ON pq.question_id = q.id
     WHERE pq.paper_id = ? AND q.is_deleted = 0
     ORDER BY pq.sort_order, pq.id`,
    [id],
  );
  paper.questions = questions;
  return paper;
}

/**
 * 查询试卷基础信息（不含题目）
 */
export async function findPaperBasic(id) {
  return await queryOne(
    `SELECT id, name, total_score, build_mode, creator_id, is_published FROM papers WHERE id = ?`,
    [id],
  );
}

/**
 * 创建试卷（返回试卷ID）
 */
export async function createPaper({ name, buildMode, creatorId, totalScore }) {
  return await insert(
    `INSERT INTO papers (name, total_score, build_mode, creator_id, is_published) VALUES (?, ?, ?, ?, 0)`,
    [name, totalScore || 0, buildMode || 'MANUAL', creatorId],
  );
}

/**
 * 批量插入试卷题目关联
 * @param {Array} items - [{questionId, score, sortOrder}]
 */
export async function addPaperQuestions(paperId, items) {
  if (!items || items.length === 0) return 0;
  // 逐条插入以保证参数化
  let affected = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    affected += await update(
      `INSERT INTO paper_questions (paper_id, question_id, score, sort_order) VALUES (?, ?, ?, ?)`,
      [paperId, it.questionId, it.score, it.sortOrder ?? i],
    );
  }
  return affected;
}

/**
 * 更新试卷总分
 */
export async function updateTotalScore(id, totalScore) {
  return await update(`UPDATE papers SET total_score = ? WHERE id = ?`, [totalScore, id]);
}

/**
 * 删除试卷的所有题目关联（重新组卷前清理）
 */
export async function clearPaperQuestions(paperId) {
  return await update(`DELETE FROM paper_questions WHERE paper_id = ?`, [paperId]);
}

/**
 * 删除试卷（需未被考试引用，由 service 校验）
 */
export async function deletePaper(id) {
  // 先删关联再删试卷
  await update(`DELETE FROM paper_questions WHERE paper_id = ?`, [id]);
  return await update(`DELETE FROM papers WHERE id = ?`, [id]);
}

/**
 * 标记试卷已发布
 */
export async function markPublished(id) {
  return await update(`UPDATE papers SET is_published = 1 WHERE id = ?`, [id]);
}

/**
 * 检查试卷是否被考试引用
 */
export async function isPaperReferenced(id) {
  const row = await queryOne(`SELECT COUNT(*) AS c FROM exams WHERE paper_id = ?`, [id]);
  return (row?.c || 0) > 0;
}

export default {
  findPapers, findPaperById, findPaperBasic, createPaper, addPaperQuestions,
  updateTotalScore, clearPaperQuestions, deletePaper, markPublished, isPaperReferenced,
};