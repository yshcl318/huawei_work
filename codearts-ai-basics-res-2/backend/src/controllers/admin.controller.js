// ============================================================
// 系统管理控制器（admin.controller.js）
// 系统配置、操作日志、登录日志、数据备份
// ============================================================
import Joi from 'joi';
import adminService from '../services/admin.service.js';
import { success } from '../utils/response.js';
import { validate, schemas } from '../utils/validator.js';

/**
 * 查询系统配置
 * GET /admin/configs
 */
export async function getConfigs(req, res, next) {
  try {
    const result = await adminService.getConfigs();
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 修改系统配置
 * PUT /admin/configs
 */
export async function updateConfigs(req, res, next) {
  try {
    const data = validate(req.body, Joi.object().pattern(Joi.string(), Joi.string().allow('')), '配置参数');
    await adminService.updateConfigs(data);
    return success(res, '修改成功', null);
  } catch (err) { next(err); }
}

/**
 * 操作日志查询
 * GET /admin/operation-logs
 */
export async function operationLogs(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({
      ...schemas.pagination,
      userId: Joi.number().integer(),
      module: Joi.string().allow(''),
      startTime: Joi.string().allow(''),
      endTime: Joi.string().allow(''),
    }), '查询参数');
    const result = await adminService.operationLogs(data);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 登录日志查询
 * GET /admin/login-logs
 */
export async function loginLogs(req, res, next) {
  try {
    const data = validate(req.query, Joi.object({ ...schemas.pagination }), '查询参数');
    const result = await adminService.loginLogs(data);
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 备份记录查看
 * GET /admin/backups
 */
export async function listBackups(req, res, next) {
  try {
    const result = await adminService.listBackups();
    return success(res, '操作成功', result);
  } catch (err) { next(err); }
}

/**
 * 手动数据备份
 * POST /admin/backups
 */
export async function createBackup(req, res, next) {
  try {
    const result = await adminService.createBackup(req.user.userId);
    return success(res, '备份成功', result);
  } catch (err) { next(err); }
}

export default { getConfigs, updateConfigs, operationLogs, loginLogs, listBackups, createBackup };