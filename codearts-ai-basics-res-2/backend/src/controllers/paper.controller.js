// ============================================================
// 试卷控制器（paper.controller.js）
// ============================================================
import Joi from 'joi';
import paperService from '../services/paper.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

const manualPaperSchema = Joi.object({
  name: Joi.string().required(),
  questions: Joi.array().items(Joi.object({
    questionId: Joi.number().integer().required(),
    score: schemas.score.required(),
  })).min(1).required(),
});

const randomPaperSchema = Joi.object({
  name: Joi.string().required(),
  rules: Joi.array().items(Joi.object({
    type: schemas.questionType,
    count: Joi.number().integer().min(1).required(),
    difficulty: schemas.difficulty,
    knowledgePoint: Joi.string().allow('', null),
    bankId: Joi.number().integer(),
  })).min(1).required(),
});

/**
 * 查询试卷列表
 * GET /papers
 */
export async function list(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({
      ...schemas.pagination,
    }), '查询参数');
    // 教师只看自己的试卷，管理员可看全部
    const creatorId = req.user.role === 'TEACHER' ? req.user.userId : null;
    const result = await paperService.listPapers({ ...data, creatorId });
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 查询试卷详情
 * GET /papers/:id
 */
export async function detail(req, res, next) {
  try {
    const paper = await paperService.getPaper(Number(req.params.id));
    return success(res, '操作成功', paper);
  } catch (err) { next(err); }
}

/**
 * 手工组卷
 * POST /papers/manual
 */
export async function manualBuild(req, res, next) {
  try {
    const data = validate(req.body, manualPaperSchema, '组卷参数');
    const result = await paperService.manualBuild(data, req.user.userId);
    return success(res, '组卷成功', result);
  } catch (err) { next(err); }
}

/**
 * 随机组卷
 * POST /papers/random
 */
export async function randomBuild(req, res, next) {
  try {
    const data = validate(req.body, randomPaperSchema, '组卷参数');
    const result = await paperService.randomBuild(data, req.user.userId);
    return success(res, '组卷成功', result);
  } catch (err) { next(err); }
}

/**
 * 修改试卷
 * PUT /papers/:id
 */
export async function update(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      name: Joi.string().required(),
      questions: Joi.array().items(Joi.object({
        questionId: Joi.number().integer().required(),
        score: schemas.score.required(),
      })).min(1).required(),
    }), '试卷参数');
    await paperService.updatePaper(Number(req.params.id), data);
    return success(res, '修改成功', null);
  } catch (err) { next(err); }
}

/**
 * 删除试卷
 * DELETE /papers/:id
 */
export async function remove(req, res, next) {
  try {
    await paperService.deletePaper(Number(req.params.id));
    return success(res, '删除成功', null);
  } catch (err) { next(err); }
}

export default { list, detail, manualBuild, randomBuild, update, remove };