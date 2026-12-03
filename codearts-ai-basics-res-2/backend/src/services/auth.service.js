// ============================================================
// 认证业务逻辑层（auth.service.js）
// 登录(JWT签发)、修改密码、获取个人信息
// ============================================================
import userModel from '../models/user.model.js';
import logModel from '../models/log.model.js';
import { comparePassword, hashPassword } from '../utils/bcrypt.js';
import { signToken, getExpiresIn } from '../utils/jwt.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * 用户登录
 * @param {object} params - { username, password, ip }
 * @returns {{ token, expiresIn, user }}
 */
export async function login({ username, password, ip }) {
  const user = await userModel.findByUsername(username);

  // 用户不存在
  if (!user) {
    await logModel.addLoginLog({ username, ip, isSuccess: false, failReason: '账号不存在' });
    throw new BizError(ErrorCode.UNAUTHORIZED, '账号或密码错误', 401);
  }
  // 账号禁用
  if (user.status !== 1) {
    await logModel.addLoginLog({ userId: user.id, username, ip, isSuccess: false, failReason: '账号已禁用' });
    throw new BizError(ErrorCode.LOCKED, '账号已被禁用，请联系管理员', 423);
  }
  // 密码校验
  const ok = await comparePassword(password, user.password_hash);
  if (!ok) {
    await logModel.addLoginLog({ userId: user.id, username, ip, isSuccess: false, failReason: '密码错误' });
    throw new BizError(ErrorCode.UNAUTHORIZED, '账号或密码错误', 401);
  }

  // 更新最后登录时间
  await userModel.updateLastLogin(user.id);
  // 记录登录成功日志
  await logModel.addLoginLog({ userId: user.id, username, ip, isSuccess: true });

  // 签发 JWT
  const token = signToken({ userId: user.id, role: user.role, username: user.username });

  logger.info(`用户登录成功: ${username}(${user.role})`);

  return {
    token,
    expiresIn: getExpiresIn(),
    user: {
      id: user.id,
      username: user.username,
      realName: user.real_name,
      role: user.role,
      userNo: user.user_no,
      classId: user.class_id,
      status: user.status,
    },
  };
}

/**
 * 修改密码
 * @param {number} userId
 * @param {string} oldPassword
 * @param {string} newPassword
 */
export async function changePassword(userId, oldPassword, newPassword) {
  const user = await userModel.findByUsername(
    (await userModel.findById(userId))?.username,
  );
  if (!user) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);

  const ok = await comparePassword(oldPassword, user.password_hash);
  if (!ok) throw new BizError(ErrorCode.BAD_REQUEST, '原密码错误');

  const hash = await hashPassword(newPassword);
  await userModel.updatePassword(userId, hash);
  logger.info(`用户修改密码: userId=${userId}`);
}

/**
 * 获取当前登录用户信息
 */
export async function getProfile(userId) {
  const user = await userModel.findById(userId);
  if (!user) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);
  return {
    id: user.id,
    username: user.username,
    realName: user.real_name,
    role: user.role,
    userNo: user.user_no,
    classId: user.class_id,
    status: user.status,
    lastLoginAt: user.last_login_at,
    createdAt: user.created_at,
  };
}

export default { login, changePassword, getProfile };