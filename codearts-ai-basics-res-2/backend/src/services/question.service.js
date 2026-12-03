// ============================================================
// 题库与题目业务逻辑层（question.service.js）
// 题库CRUD、题目CRUD、批量导入、随机抽题预检
// ============================================================
import questionModel from '../models/question.model.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

// ---------- 题库 ----------

/**
 * 查询题库列表
 */
export async function listBanks(creatorId) {
  return await questionModel.findBanks(creatorId);
}

/**
 * 创建题库
 */
export async function createBank({ name, description, creatorId }) {
  const id = await questionModel.createBank({ name, description, creatorId });
  logger.info(`创建题库: ${name}, id=${id}`);
  return { id };
}

/**
 * 删除题库（逻辑删除）
 */
export async function deleteBank(id) {
  const bank = await questionModel.findBankById(id);
  if (!bank) throw new BizError(ErrorCode.NOT_FOUND, '题库不存在', 404);
  await questionModel.deleteBank(id);
  logger.info(`删除题库: id=${id}`);
}

// ---------- 题目 ----------

/**
 * 分页查询题目
 */
export async function listQuestions(params) {
  return await questionModel.findQuestions(params);
}

/**
 * 查询题目详情
 */
export async function getQuestion(id) {
  const q = await questionModel.findQuestionById(id);
  if (!q) throw new BizError(ErrorCode.NOT_FOUND, '题目不存在', 404);
  // 解析 options JSON
  if (q.options && typeof q.options === 'string') {
    try { q.options = JSON.parse(q.options); } catch { /* 保持原值 */ }
  }
  return q;
}

/**
 * 创建题目
 */
export async function createQuestion(data, creatorId) {
  // 校验题库存在
  const bank = await questionModel.findBankById(data.bankId);
  if (!bank) throw new BizError(ErrorCode.NOT_FOUND, '题库不存在', 404);

  const id = await questionModel.createQuestion({ ...data, creatorId });
  logger.info(`创建题目: type=${data.type}, id=${id}`);
  return { id };
}

/**
 * 更新题目
 */
export async function updateQuestion(id, data) {
  const exist = await questionModel.findQuestionById(id);
  if (!exist) throw new BizError(ErrorCode.NOT_FOUND, '题目不存在', 404);
  await questionModel.updateQuestion(id, data);
  logger.info(`更新题目: id=${id}`);
}

/**
 * 删除题目（逻辑删除，已被试卷引用禁止）
 */
export async function deleteQuestion(id) {
  const exist = await questionModel.findQuestionById(id);
  if (!exist) throw new BizError(ErrorCode.NOT_FOUND, '题目不存在', 404);
  const referenced = await questionModel.isQuestionReferenced(id);
  if (referenced) {
    throw new BizError(ErrorCode.CONFLICT, '题目已被试卷引用，无法删除', 409);
  }
  await questionModel.deleteQuestion(id);
  logger.info(`删除题目: id=${id}`);
}

/**
 * 批量导入题目
 * @param {Array} questions - [{ bankId, type, content, options, answer, score, difficulty, knowledgePoint }]
 * @param {number} creatorId
 */
export async function batchImportQuestions(questions, creatorId) {
  let successCount = 0;
  let failCount = 0;
  const failures = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    try {
      if (!q.bankId || !q.type || !q.content || !q.answer) {
        throw new Error('缺少必填字段');
      }
      await questionModel.createQuestion({ ...q, creatorId });
      successCount++;
    } catch (err) {
      failCount++;
      failures.push({ row: i + 1, reason: err.message });
    }
  }
  logger.info(`批量导入题目: 成功${successCount}, 失败${failCount}`);
  return { successCount, failCount, failures };
}

export default {
  listBanks, createBank, deleteBank,
  listQuestions, getQuestion, createQuestion, updateQuestion, deleteQuestion, batchImportQuestions,
};