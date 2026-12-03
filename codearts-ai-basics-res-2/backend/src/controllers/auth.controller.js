// ============================================================
// 认证控制器（auth.controller.js）
// 参数校验 + 调用 Service + 统一响应封装
// ============================================================
import Joi from 'joi';
import authService from '../services/auth.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

/**
 * 登录
 * POST /auth/login
 */
export async function login(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      username: Joi.string().required(),
      password: Joi.string().required(),
    }), '登录参数');
    const result = await authService.login({ ...data, ip: req.ip });
    return success(res, '登录成功', result);
  } catch (err) { next(err); }
}

/**
 * 退出登录
 * POST /auth/logout
 */
export async function logout(req, res, next) {
  try {
    // JWT 无状态，前端清除本地令牌即可；服务端可选维护黑名单
    return success(res, '退出成功', null);
  } catch (err) { next(err); }
}

/**
 * 修改密码
 * PUT /auth/change-password
 */
export async function changePassword(req, res, next) {
  try {
    const data = validate(req.body, Joi.object({
      oldPassword: Joi.string().required(),
      newPassword: Joi.string().min(6).required(),
    }), '修改密码参数');
    await authService.changePassword(req.user.userId, data.oldPassword, data.newPassword);
    return success(res, '密码修改成功', null);
  } catch (err) { next(err); }
}

/**
 * 获取个人信息
 * GET /auth/profile
 */
export async function profile(req, res, next) {
  try {
    const user = await authService.getProfile(req.user.userId);
    return success(res, '操作成功', user);
  } catch (err) { next(err); }
}

export default { login, logout, changePassword, profile };