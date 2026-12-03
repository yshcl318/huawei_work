// ============================================================
// 用户管理业务逻辑层（user.service.js）
// 用户CRUD、批量导入、重置密码（管理员）
// ============================================================
import userModel from '../models/user.model.js';
import { hashPassword } from '../utils/bcrypt.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';

const DEFAULT_PASSWORD = '123456';

/**
 * 分页查询用户列表
 */
export async function listUsers({ page, pageSize, realName, role, userNo }) {
  return await userModel.findList({ page, pageSize, realName, role, userNo });
}

/**
 * 查询用户详情
 */
export async function getUser(id) {
  const user = await userModel.findById(id);
  if (!user) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);
  return user;
}

/**
 * 创建用户
 */
export async function createUser({ username, password, realName, role, userNo, classId }) {
  // 检查用户名唯一
  const exist = await userModel.findByUsername(username);
  if (exist) throw new BizError(ErrorCode.CONFLICT, '用户名已存在', 409);

  const passwordHash = await hashPassword(password);
  const id = await userModel.create({ username, passwordHash, realName, role, userNo, classId });
  logger.info(`创建用户: ${username}(${role}), id=${id}`);
  return { id };
}

/**
 * 更新用户
 */
export async function updateUser(id, { realName, role, userNo, classId, status }) {
  const exist = await userModel.findById(id);
  if (!exist) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);
  await userModel.updateById(id, { realName, role, userNo, classId, status });
  logger.info(`更新用户: id=${id}`);
}

/**
 * 删除用户（逻辑删除：禁用）
 */
export async function deleteUser(id) {
  const exist = await userModel.findById(id);
  if (!exist) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);
  if (exist.role === 'ADMIN') throw new BizError(ErrorCode.FORBIDDEN, '不允许删除管理员账号', 403);
  await userModel.disable(id);
  logger.info(`禁用用户: id=${id}`);
}

/**
 * 重置密码为默认值
 */
export async function resetPassword(id) {
  const exist = await userModel.findById(id);
  if (!exist) throw new BizError(ErrorCode.NOT_FOUND, '用户不存在', 404);
  const hash = await hashPassword(DEFAULT_PASSWORD);
  await userModel.updatePassword(id, hash);
  logger.info(`重置用户密码: id=${id}, 默认密码=${DEFAULT_PASSWORD}`);
  return { defaultPassword: DEFAULT_PASSWORD };
}

/**
 * 批量导入用户（简化版：接收数组，逐条插入，统计成功/失败）
 * @param {Array} users - [{ username, password, realName, role, userNo, classId }]
 * @returns {{ successCount, failCount, failures }}
 */
export async function batchImportUsers(users) {
  let successCount = 0;
  let failCount = 0;
  const failures = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    try {
      if (!u.username || !u.realName || !u.role) {
        throw new Error('缺少必填字段');
      }
      const exist = await userModel.findByUsername(u.username);
      if (exist) throw new Error('用户名已存在');
      const passwordHash = await hashPassword(u.password || DEFAULT_PASSWORD);
      await userModel.create({
        username: u.username,
        passwordHash,
        realName: u.realName,
        role: u.role,
        userNo: u.userNo,
        classId: u.classId,
      });
      successCount++;
    } catch (err) {
      failCount++;
      failures.push({ row: i + 1, username: u.username, reason: err.message });
    }
  }
  logger.info(`批量导入用户: 成功${successCount}, 失败${failCount}`);
  return { successCount, failCount, failures };
}

/**
 * 查询所有班级
 */
export async function listClasses() {
  return await userModel.findAllClasses();
}

export default { listUsers, getUser, createUser, updateUser, deleteUser, resetPassword, batchImportUsers, listClasses };