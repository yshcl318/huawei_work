// ============================================================
// JWT 签发与校验工具
// 算法：HS256，payload: { userId, role }
// 有效期由 JWT_EXPIRES_IN 环境变量控制（秒），默认 7200 = 2小时
// ============================================================
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'exam-system-default-secret';
const EXPIRES_IN = parseInt(process.env.JWT_EXPIRES_IN || '7200', 10);

/**
 * 签发 JWT
 * @param {object} payload - { userId, role, ... }
 * @returns {string} token
 */
export function signToken(payload) {
  return jwt.sign(payload, SECRET, {
    expiresIn: EXPIRES_IN,
    algorithm: 'HS256',
  });
}

/**
 * 校验并解析 JWT
 * @param {string} token
 * @returns {object} payload
 * @throws {Error} 令牌无效或过期
 */
export function verifyToken(token) {
  return jwt.verify(token, SECRET, { algorithms: ['HS256'] });
}

/**
 * 获取有效期（秒），供登录接口返回 expiresIn
 */
export function getExpiresIn() {
  return EXPIRES_IN;
}

export default { signToken, verifyToken, getExpiresIn };