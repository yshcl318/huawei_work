// ============================================================
// 统一响应格式工具
// 所有接口统一返回 { code, message, data }
// code: 0=成功, 非0=失败（业务错误码）
// ============================================================

/**
 * 业务错误码枚举
 */
export const ErrorCode = {
  SUCCESS: 0,
  // 客户端错误
  BAD_REQUEST: 40001,        // 参数校验失败
  UNAUTHORIZED: 40101,       // 未认证/令牌失效
  FORBIDDEN: 40301,          // 无权限访问
  NOT_FOUND: 40401,          // 资源不存在
  CONFLICT: 40901,           // 业务冲突
  LOCKED: 42301,             // 账号被锁定
  // 服务端错误
  INTERNAL_ERROR: 50000,     // 服务器内部错误
};

/**
 * 业务错误异常类
 * 抛出后由 error.middleware 统一捕获并转换为响应
 */
export class BizError extends Error {
  constructor(code, message, httpStatus = 400) {
    super(message);
    this.name = 'BizError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

/**
 * 成功响应
 * @param {object} res - Express response
 * @param {string} [message] - 提示消息
 * @param {*} [data] - 业务数据
 */
export function success(res, message = '操作成功', data = null) {
  return res.json({
    code: ErrorCode.SUCCESS,
    message,
    data,
  });
}

/**
 * 失败响应
 * @param {object} res - Express response
 * @param {number} code - 业务错误码
 * @param {string} message - 提示消息
 * @param {*} [data] - 附加数据
 * @param {number} [httpStatus] - HTTP 状态码
 */
export function fail(res, code, message, data = null, httpStatus = 200) {
  return res.status(httpStatus).json({
    code,
    message,
    data,
  });
}

/**
 * 分页结果封装
 * @param {Array} list - 当前页数据
 * @param {number} total - 总记录数
 * @param {number} page - 当前页码
 * @param {number} pageSize - 每页条数
 */
export function pageResult(list, total, page, pageSize) {
  return { list, total, page, pageSize };
}

export default { success, fail, pageResult, BizError, ErrorCode };