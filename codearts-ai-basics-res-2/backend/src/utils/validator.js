// ============================================================
// 参数校验工具（基于 Joi）
// 在 Controller 层调用 validate 校验请求体/查询参数
// 校验失败抛出 BizError(40001)
// ============================================================
import Joi from 'joi';
import { BizError, ErrorCode } from './response.js';

/**
 * 校验数据是否符合 schema
 * @param {*} data - 待校验数据
 * @param {import('joi').Schema} schema - Joi schema
 * @param {string} [label] - 校验对象名称（用于错误提示）
 * @returns {*} 校验通过的数据（经过 schema 转换）
 * @throws {BizError} 校验失败抛出 40001
 */
export function validate(data, schema, label = '参数') {
  const { error, value } = schema.validate(data, {
    abortEarly: true,   // 遇到第一个错误即返回
    stripUnknown: true, // 去除未定义的字段
    convert: true,      // 自动类型转换
  });
  if (error) {
    const msg = error.details[0]?.message || '参数校验失败';
    throw new BizError(ErrorCode.BAD_REQUEST, `${label}校验失败: ${msg}`);
  }
  return value;
}

// ============================================================
// 通用 Schema 片段（复用）
// ============================================================
export const schemas = {
  // 角色
  role: Joi.string().valid('ADMIN', 'TEACHER', 'STUDENT'),
  // 题型
  questionType: Joi.string().valid('SINGLE', 'MULTIPLE', 'JUDGE', 'FILL'),
  // 难度
  difficulty: Joi.number().integer().valid(1, 2, 3),
  // 分页
  pagination: {
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(10),
  },
  // 分值
  score: Joi.number().min(0).max(999.9),
};

export default { validate, schemas };