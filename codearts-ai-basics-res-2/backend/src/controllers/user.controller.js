// ============================================================
// 用户管理控制器（user.controller.js）
// ============================================================
import Joi from 'joi';
import userService from '../services/user.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

const createUserSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().min(6).required(),
  realName: Joi.string().required(),
  role: schemas.role.required(),
  userNo: Joi.string().allow('', null),
  classId: Joi.number().integer().allow(null),
  status: Joi.number().integer().valid(0, 1).default(1),
});

/**
 * 查询用户列表
 * GET /users
 */
export async function list(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({
      ...schemas.pagination,
      realName: Joi.string().allow(''),
      role: schemas.role,
      userNo: Joi.string().allow(''),
    }), '查询参数');
    const result = await userService.listUsers(data);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 查询用户详情
 * GET /users/:id
 */
export async function detail(req, res, next) {
  try {
    const user = await userService.getUser(Number(req.params.id));
    return success(res, '操作成功', user);
  } catch (err) { next(err); }
}

/**
 * 新增用户
 * POST /users
 */
export async function create(req, res, next) {
  try {
    const data = validate(req.body, createUserSchema, '用户参数');
    const result = await userService.createUser(data);
    return success(res, '创建成功', result);
  } catch (err) { next(err); }
}

/**
 * 修改用户
 * PUT /users/:id
 */
export async function update(req, res, next) {
  try {
    const data = validate(req.body, createUserSchema, '用户参数');
    await userService.updateUser(Number(req.params.id), data);
    return success(res, '修改成功', null);
  } catch (err) { next(err); }
}

/**
 * 删除用户
 * DELETE /users/:id
 */
export async function remove(req, res, next) {
  try {
    await userService.deleteUser(Number(req.params.id));
    return success(res, '删除成功', null);
  } catch (err) { next(err); }
}

/**
 * 重置密码
 * PUT /users/:id/reset-password
 */
export async function resetPassword(req, res, next) {
  try {
    const result = await userService.resetPassword(Number(req.params.id));
    return success(res, '密码已重置', result);
  } catch (err) { next(err); }
}

/**
 * 批量导入用户
 * POST /users/import
 * 接收 JSON 数组（简化实现，前端可通过 Excel 解析后提交 JSON）
 */
export async function importUsers(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      users: Joi.array().items(Joi.object({
        username: Joi.string().required(),
        password: Joi.string().allow('', null),
        realName: Joi.string().required(),
        role: schemas.role.required(),
        userNo: Joi.string().allow('', null),
        classId: Joi.number().integer().allow(null),
      })).min(1).required(),
    }), '导入参数');
    const result = await userService.batchImportUsers(data.users);
    return success(res, '导入完成', result);
  } catch (err) { next(err); }
}

/**
 * 查询班级列表
 * GET /classes
 */
export async function listClasses(req, res, next) {
  try {
    const result = await userService.listClasses();
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

export default { list, detail, create, update, remove, resetPassword, importUsers, listClasses };