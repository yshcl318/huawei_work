// ============================================================
// 题目与题库数据模型层（question.model.js）
// 封装 question_banks / questions 表的参数化 SQL 查询
// ============================================================
import { query, queryOne, insert, update } from '../config/database.js';

// ---------- 题库 ----------

/**
 * 查询题库列表（排除逻辑删除）
 */
export async function findBanks(creatorId) {
  const params = [];
  let sql = `SELECT id, name, description, creator_id, created_at FROM question_banks WHERE is_deleted = 0`;
  if (creatorId) { sql += ` AND creator_id = ?`; params.push(creatorId); }
  sql += ` ORDER BY id DESC`;
  return await query(sql, params);
}

/**
 * 查询题库详情
 */
export async function findBankById(id) {
  return await queryOne(`SELECT id, name, description, creator_id FROM question_banks WHERE id = ? AND is_deleted = 0`, [id]);
}

/**
 * 创建题库
 */
export async function createBank({ name, description, creatorId }) {
  return await insert(
    `INSERT INTO question_banks (name, description, creator_id) VALUES (?, ?, ?)`,
    [name, description || null, creatorId],
  );
}

/**
 * 逻辑删除题库
 */
export async function deleteBank(id) {
  return await update(`UPDATE question_banks SET is_deleted = 1 WHERE id = ?`, [id]);
}

// ---------- 题目 ----------

/**
 * 分页查询题目
 */
export async function findQuestions({ page, pageSize, bankId, type, difficulty, knowledgePoint, keyword }) {
  const where = ['q.is_deleted = 0'];
  const params = [];
  if (bankId) { where.push('q.bank_id = ?'); params.push(bankId); }
  if (type) { where.push('q.type = ?'); params.push(type); }
  if (difficulty) { where.push('q.difficulty = ?'); params.push(difficulty); }
  if (knowledgePoint) { where.push('q.knowledge_point = ?'); params.push(knowledgePoint); }
  if (keyword) { where.push('q.content LIKE ?'); params.push(`%${keyword}%`); }

  const whereSql = where.join(' AND ');
  const offset = (page - 1) * pageSize;

  const total = (await queryOne(`SELECT COUNT(*) AS c FROM questions q WHERE ${whereSql}`, params))?.c || 0;
  const list = await query(
    `SELECT q.id, q.bank_id, q.type, q.content, q.options, q.answer, q.score,
            q.difficulty, q.knowledge_point, q.creator_id, q.created_at, q.updated_at
     FROM questions q
     WHERE ${whereSql}
     ORDER BY q.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { list, total };
}

/**
 * 查询题目详情
 */
export async function findQuestionById(id) {
  return await queryOne(
    `SELECT id, bank_id, type, content, options, answer, score, difficulty, knowledge_point, creator_id
     FROM questions WHERE id = ? AND is_deleted = 0`,
    [id],
  );
}

/**
 * 按 ID 列表查询题目（组卷/阅卷用）
 */
export async function findQuestionsByIds(ids) {
  if (!ids || ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  return await query(
    `SELECT id, bank_id, type, content, options, answer, score, difficulty, knowledge_point
     FROM questions WHERE id IN (${placeholders}) AND is_deleted = 0`,
    ids,
  );
}

/**
 * 创建题目
 */
export async function createQuestion(data) {
  return await insert(
    `INSERT INTO questions (bank_id, type, content, options, answer, score, difficulty, knowledge_point, creator_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.bankId, data.type, data.content,
      data.options ? JSON.stringify(data.options) : null,
      data.answer, data.score ?? 2,
      data.difficulty ?? 2, data.knowledgePoint || null, data.creatorId,
    ],
  );
}

/**
 * 更新题目
 */
export async function updateQuestion(id, data) {
  return await update(
    `UPDATE questions SET bank_id = ?, type = ?, content = ?, options = ?, answer = ?,
            score = ?, difficulty = ?, knowledge_point = ? WHERE id = ?`,
    [
      data.bankId, data.type, data.content,
      data.options ? JSON.stringify(data.options) : null,
      data.answer, data.score ?? 2,
      data.difficulty ?? 2, data.knowledgePoint || null, id,
    ],
  );
}

/**
 * 逻辑删除题目
 */
export async function deleteQuestion(id) {
  return await update(`UPDATE questions SET is_deleted = 1 WHERE id = ?`, [id]);
}

/**
 * 检查题目是否被试卷引用
 */
export async function isQuestionReferenced(id) {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM paper_questions pq JOIN papers p ON pq.paper_id = p.id
     WHERE pq.question_id = ?`,
    [id],
  );
  return (row?.c || 0) > 0;
}

/**
 * 按规则统计题目数量（随机组卷预检）
 */
export async function countByRule({ bankId, type, difficulty, knowledgePoint }) {
  const where = ['is_deleted = 0'];
  const params = [];
  if (bankId) { where.push('bank_id = ?'); params.push(bankId); }
  if (type) { where.push('type = ?'); params.push(type); }
  if (difficulty) { where.push('difficulty = ?'); params.push(difficulty); }
  if (knowledgePoint) { where.push('knowledge_point = ?'); params.push(knowledgePoint); }
  const row = await queryOne(`SELECT COUNT(*) AS c FROM questions WHERE ${where.join(' AND ')}`, params);
  return row?.c || 0;
}

/**
 * 按规则随机抽取题目（随机组卷）
 */
export async function randomPick({ bankId, type, difficulty, knowledgePoint, count }) {
  const where = ['is_deleted = 0'];
  const params = [];
  if (bankId) { where.push('bank_id = ?'); params.push(bankId); }
  if (type) { where.push('type = ?'); params.push(type); }
  if (difficulty) { where.push('difficulty = ?'); params.push(difficulty); }
  if (knowledgePoint) { where.push('knowledge_point = ?'); params.push(knowledgePoint); }
  return await query(
    `SELECT id, type, content, options, answer, score, difficulty, knowledge_point
     FROM questions WHERE ${where.join(' AND ')} ORDER BY RAND() LIMIT ?`,
    [...params, count],
  );
}

export default {
  findBanks, findBankById, createBank, deleteBank,
  findQuestions, findQuestionById, findQuestionsByIds,
  createQuestion, updateQuestion, deleteQuestion, isQuestionReferenced,
  countByRule, randomPick,
};