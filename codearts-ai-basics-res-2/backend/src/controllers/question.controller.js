// ============================================================
// 题库与题目控制器（question.controller.js）
// ============================================================
import Joi from 'joi';
import questionService from '../services/question.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

const createQuestionSchema = Joi.object({
  bankId: Joi.number().integer().required(),
  type: schemas.questionType.required(),
  content: Joi.string().required(),
  options: Joi.array().items(Joi.string()).allow(null),
  answer: Joi.string().required(),
  score: schemas.score.default(2),
  difficulty: schemas.difficulty.default(2),
  knowledgePoint: Joi.string().allow('', null),
});

// ---------- 题库 ----------

/**
 * 查询题库列表
 * GET /question-banks
 */
export async function listBanks(req, res, next) {
  try {
    // 教师只能看自己的题库，管理员可看全部
    const creatorId = req.user.role === 'TEACHER' ? req.user.userId : null;
    const result = await questionService.listBanks(creatorId);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 新增题库
 * POST /question-banks
 */
export async function createBank(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      name: Joi.string().required(),
      description: Joi.string().allow('', null),
    }), '题库参数');
    const result = await questionService.createBank({ ...data, creatorId: req.user.userId });
    return success(res, '创建成功', result);
  } catch (err) { next(err); }
}

/**
 * 删除题库
 * DELETE /question-banks/:id
 */
export async function deleteBank(req, res, next) {
  try {
    await questionService.deleteBank(Number(req.params.id));
    return success(res, '删除成功', null);
  } catch (err) { next(err); }
}

// ---------- 题目 ----------

/**
 * 查询题目列表
 * GET /questions
 */
export async function listQuestions(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({
      ...schemas.pagination,
      bankId: Joi.number().integer(),
      type: schemas.questionType,
      difficulty: Joi.number().integer(),
      knowledgePoint: Joi.string().allow(''),
      keyword: Joi.string().allow(''),
    }), '查询参数');
    const result = await questionService.listQuestions(data);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 查询题目详情
 * GET /questions/:id
 */
export async function getQuestion(req, res, next) {
  try {
    const q = await questionService.getQuestion(Number(req.params.id));
    return success(res, '操作成功', q);
  } catch (err) { next(err); }
}

/**
 * 新增题目
 * POST /questions
 */
export async function createQuestion(req, res, next) {
  try {
    const data = validate(req.body, createQuestionSchema, '题目参数');
    const result = await questionService.createQuestion(data, req.user.userId);
    return success(res, '录入成功', result);
  } catch (err) { next(err); }
}

/**
 * 修改题目
 * PUT /questions/:id
 */
export async function updateQuestion(req, res, next) {
  try {
    const data = validate(req.body, createQuestionSchema, '题目参数');
    await questionService.updateQuestion(Number(req.params.id), data);
    return success(res, '修改成功', null);
  } catch (err) { next(err); }
}

/**
 * 删除题目
 * DELETE /questions/:id
 */
export async function deleteQuestion(req, res, next) {
  try {
    await questionService.deleteQuestion(Number(req.params.id));
    return success(res, '删除成功', null);
  } catch (err) { next(err); }
}

/**
 * 批量导入题目
 * POST /questions/import
 */
export async function importQuestions(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      bankId: Joi.number().integer().required(),
      questions: Joi.array().items(createQuestionSchema).min(1).required(),
    }), '导入参数');
    const result = await questionService.batchImportQuestions(data.questions, req.user.userId);
    return success(res, '导入完成', result);
  } catch (err) { next(err); }
}

export default {
  listBanks, createBank, deleteBank,
  listQuestions, getQuestion, createQuestion, updateQuestion, deleteQuestion, importQuestions,
};