// ============================================================
// JWT 鉴权中间件
// 从 Authorization: Bearer {token} 解析并校验令牌
// 校验通过后将用户信息挂载到 req.user
// ============================================================
import { verifyToken } from '../utils/jwt.js';
import { fail, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 鉴权中间件：校验 JWT 令牌
 * 用法：router.get('/profile', auth, controller)
 */
export function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return fail(res, ErrorCode.UNAUTHORIZED, '未登录或令牌缺失', null, 401);
  }

  try {
    const payload = verifyToken(token);
    // 挂载用户信息到 req.user，供后续中间件与控制器使用
    req.user = {
      userId: payload.userId,
      role: payload.role,
      username: payload.username,
    };
    next();
  } catch (err) {
    logger.warn('JWT 校验失败:', err.message);
    return fail(res, ErrorCode.UNAUTHORIZED, '令牌无效或已过期，请重新登录', null, 401);
  }
}

/**
 * 可选鉴权：有令牌则解析，无令牌也放行（用于公开但可识别身份的接口）
 */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = verifyToken(token);
    req.user = { userId: payload.userId, role: payload.role, username: payload.username };
  } catch {
    req.user = null;
  }
  next();
}

export default auth;