// ============================================================
// 统一错误处理中间件
// 捕获控制器/服务层抛出的异常，转换为统一响应格式
// - BizError: 业务错误，按其 code/httpStatus 返回
// - 其他错误: 视为内部错误，返回 50000
// ============================================================
import { fail, BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 404 处理：未匹配到任何路由
 */
export function notFound(req, res) {
  return fail(res, ErrorCode.NOT_FOUND, `接口不存在: ${req.method} ${req.originalUrl}`, null, 404);
}

/**
 * 全局错误处理（四参数中间件）
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof BizError) {
    // 业务错误
    return fail(res, err.code, err.message, null, err.httpStatus || 200);
  }

  // MySQL 错误的简单识别
  if (err && err.code === 'ER_DUP_ENTRY') {
    logger.warn('唯一约束冲突:', err.message);
    return fail(res, ErrorCode.CONFLICT, '数据已存在，请勿重复操作', null, 409);
  }
  if (err && err.code === 'ER_NO_REFERENCED_ROW_2') {
    logger.warn('外键约束失败:', err.message);
    return fail(res, ErrorCode.BAD_REQUEST, '关联数据不存在', null, 400);
  }

  // 其他未知错误
  logger.error('未捕获异常:', err?.stack || err?.message || err);
  return fail(
    res,
    ErrorCode.INTERNAL_ERROR,
    process.env.NODE_ENV === 'production' ? '服务器内部错误' : (err?.message || '服务器内部错误'),
    null,
    500,
  );
}

export default errorHandler;