// ============================================================
// RBAC 角色权限中间件
// 声明接口所需角色，越权返回 403
// 用法：router.post('/users', auth, role('ADMIN'), controller)
// ============================================================
import { fail, ErrorCode } from '../utils/response.js';

/**
 * 角色权限校验中间件工厂
 * @param  {...string} allowedRoles - 允许的角色列表，如 'ADMIN','TEACHER'
 * @returns {Function} Express 中间件
 */
export function role(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return fail(res, ErrorCode.UNAUTHORIZED, '未登录', null, 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      return fail(res, ErrorCode.FORBIDDEN, `无权限访问，需要角色: ${allowedRoles.join('/')}`, null, 403);
    }
    next();
  };
}

// 角色常量，便于引用
export const Roles = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
};

export default role;