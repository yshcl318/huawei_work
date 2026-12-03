// ============================================================
// 测试辅助：生成各角色 JWT 令牌
// 用于集成测试中模拟已登录用户
// ============================================================
import { signToken } from '../../src/utils/jwt.js';

/** 管理员令牌 */
export const adminToken = () =>
  signToken({ userId: 1, role: 'ADMIN', username: 'admin' });

/** 教师令牌 */
export const teacherToken = (userId = 10) =>
  signToken({ userId, role: 'TEACHER', username: 'teacher01' });

/** 学生令牌 */
export const studentToken = (userId = 100) =>
  signToken({ userId, role: 'STUDENT', username: 'student01' });

/** 生成指定角色和用户ID的令牌 */
export const tokenFor = (role, userId = 1, username = 'testuser') =>
  signToken({ userId, role, username });

/** 拼接 Bearer 头 */
export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });