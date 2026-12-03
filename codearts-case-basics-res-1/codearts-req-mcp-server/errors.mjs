/**
 * 统一错误处理模块
 *
 * 所有错误均以 { content, isError: true } 结构返回，不抛异常、不崩溃。
 * 错误体为 JSON 字符串，包含 error_code、error_msg 及附加详情。
 */

/* ── 错误码常量 ────────────────────────────────────────── */

export const ErrorCodes = Object.freeze({
  INVALID_ARGUMENTS: 'INVALID_ARGUMENTS', // 参数校验失败
  MISSING_CONFIG:    'MISSING_CONFIG',    // 环境变量缺失
  NETWORK_ERROR:     'NETWORK_ERROR',     // 网络异常
  API_ERROR:         'API_ERROR',         // 华为云 API 报错（透传）
});

/* ── 响应构造函数 ──────────────────────────────────────── */

/**
 * 构造结构化错误响应
 * @param {string} code      - 错误码
 * @param {string} message   - 中文错误描述
 * @param {Object} [extra={}] - 附加详情字段
 */
export function makeErrorResponse(code, message, extra = {}) {
  // error_code / error_msg 始终优先，不被 extra 中的同名字段覆盖
  const payload = { ...extra, error_code: code, error_msg: message };
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    isError: true,
  };
}

/**
 * 构造成功响应
 * @param {Object} data - 返回数据
 */
export function makeSuccessResponse(data) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    isError: false,
  };
}

/* ── 便捷错误工厂 ──────────────────────────────────────── */

/** 参数非法 */
export function invalidArguments(message, extra = {}) {
  return makeErrorResponse(ErrorCodes.INVALID_ARGUMENTS, message, extra);
}

/** 配置缺失 */
export function missingConfig(message, extra = {}) {
  return makeErrorResponse(ErrorCodes.MISSING_CONFIG, message, extra);
}

/** 网络异常 */
export function networkError(message, extra = {}) {
  return makeErrorResponse(ErrorCodes.NETWORK_ERROR, message, extra);
}

/**
 * 华为云 API 报错（透传 error_code / error_msg / http_status）
 * @param {string} apiErrorCode - 华为云返回的 error_code
 * @param {string} apiErrorMsg  - 华为云返回的 error_msg
 * @param {number} httpStatus   - HTTP 状态码
 * @param {Object} [extra={}]    - 附加详情
 */
export function apiError(apiErrorCode, apiErrorMsg, httpStatus, extra = {}) {
  return makeErrorResponse(
    apiErrorCode || `HTTP_${httpStatus}`,
    apiErrorMsg || `API 返回 HTTP ${httpStatus}`,
    { http_status: httpStatus, ...extra },
  );
}