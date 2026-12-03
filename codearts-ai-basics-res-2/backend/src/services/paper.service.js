// ============================================================
// 试卷业务逻辑层（paper.service.js）
// 试卷CRUD、手工组卷、随机组卷
// ============================================================
import paperModel from '../models/paper.model.js';
import questionModel from '../models/question.model.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 分页查询试卷列表
 */
export async function listPapers({ page, pageSize, creatorId }) {
  return await paperModel.findPapers({ page, pageSize, creatorId });
}

/**
 * 查询试卷详情（含题目）
 */
export async function getPaper(id) {
  const paper = await paperModel.findPaperById(id);
  if (!paper) throw new BizError(ErrorCode.NOT_FOUND, '试卷不存在', 404);
  // 解析 options JSON
  for (const q of paper.questions || []) {
    if (q.options && typeof q.options === 'string') {
      try { q.options = JSON.parse(q.options); } catch { /* ignore */ }
    }
  }
  return paper;
}

/**
 * 手工组卷
 * @param {object} params - { name, questions: [{ questionId, score }] }
 * @param {number} creatorId
 */
export async function manualBuild({ name, questions }, creatorId) {
  if (!questions || questions.length === 0) {
    throw new BizError(ErrorCode.BAD_REQUEST, '试卷至少包含一道题目');
  }
  // 校验题目存在
  const ids = questions.map((q) => q.questionId);
  const found = await questionModel.findQuestionsByIds(ids);
  if (found.length !== ids.length) {
    throw new BizError(ErrorCode.BAD_REQUEST, '部分题目不存在或已删除');
  }

  // 计算总分
  const totalScore = questions.reduce((sum, q) => sum + Number(q.score || 0), 0);

  // 创建试卷
  const paperId = await paperModel.createPaper({ name, buildMode: 'MANUAL', creatorId, totalScore });
  // 写入题目关联
  await paperModel.addPaperQuestions(paperId, questions.map((q, i) => ({
    questionId: q.questionId, score: q.score, sortOrder: i,
  })));

  logger.info(`手工组卷: ${name}, paperId=${paperId}, 题数=${questions.length}`);
  return { paperId };
}

/**
 * 随机组卷
 * @param {object} params - { name, rules: [{ type, count, difficulty, knowledgePoint }] }
 * @param {number} creatorId
 */
export async function randomBuild({ name, rules }, creatorId) {
  if (!rules || rules.length === 0) {
    throw new BizError(ErrorCode.BAD_REQUEST, '请配置抽题规则');
  }

  // 预检：每条规则题库是否满足数量
  const allPicks = [];
  let totalScore = 0;
  for (const rule of rules) {
    const available = await questionModel.countByRule(rule);
    if (available < rule.count) {
      throw new BizError(
        ErrorCode.CONFLICT,
        `题型${rule.type}满足条件的题目不足: 需要${rule.count}, 实际${available}`,
        409,
      );
    }
    const picked = await questionModel.randomPick({ ...rule, count: rule.count });
    for (const q of picked) {
      allPicks.push({ questionId: q.id, score: Number(q.score) });
      totalScore += Number(q.score);
    }
  }

  // 创建试卷
  const paperId = await paperModel.createPaper({ name, buildMode: 'RANDOM', creatorId, totalScore });
  await paperModel.addPaperQuestions(paperId, allPicks.map((p, i) => ({
    questionId: p.questionId, score: p.score, sortOrder: i,
  })));

  logger.info(`随机组卷: ${name}, paperId=${paperId}, 题数=${allPicks.length}`);
  return { paperId };
}

/**
 * 修改试卷（重新设置题目）
 */
export async function updatePaper(id, { name, questions }) {
  const paper = await paperModel.findPaperBasic(id);
  if (!paper) throw new BizError(ErrorCode.NOT_FOUND, '试卷不存在', 404);
  if (paper.is_published) {
    throw new BizError(ErrorCode.CONFLICT, '已发布的试卷不允许修改', 409);
  }
  if (!questions || questions.length === 0) {
    throw new BizError(ErrorCode.BAD_REQUEST, '试卷至少包含一道题目');
  }

  const totalScore = questions.reduce((sum, q) => sum + Number(q.score || 0), 0);
  // 清除旧题目关联
  await paperModel.clearPaperQuestions(id);
  // 写入新关联
  await paperModel.addPaperQuestions(id, questions.map((q, i) => ({
    questionId: q.questionId, score: q.score, sortOrder: i,
  })));
  await paperModel.updateTotalScore(id, totalScore);
  logger.info(`修改试卷: id=${id}`);
}

/**
 * 删除试卷
 */
export async function deletePaper(id) {
  const paper = await paperModel.findPaperBasic(id);
  if (!paper) throw new BizError(ErrorCode.NOT_FOUND, '试卷不存在', 404);
  const referenced = await paperModel.isPaperReferenced(id);
  if (referenced) {
    throw new BizError(ErrorCode.CONFLICT, '试卷已被考试引用，无法删除', 409);
  }
  await paperModel.deletePaper(id);
  logger.info(`删除试卷: id=${id}`);
}

export default { listPapers, getPaper, manualBuild, randomBuild, updatePaper, deletePaper };