// ============================================================
// 用户数据模型层（user.model.js）
// 封装 users / classes 表的参数化 SQL 查询
// ============================================================
import { query, queryOne, insert, update } from '../config/database.js';

/**
 * 按用户名查询用户（登录用）
 */
export async function findByUsername(username) {
  return await queryOne(
    `SELECT id, username, password_hash, real_name, role, user_no, class_id, status, last_login_at
     FROM users WHERE username = ? LIMIT 1`,
    [username],
  );
}

/**
 * 按 ID 查询用户（不含密码）
 */
export async function findById(id) {
  return await queryOne(
    `SELECT id, username, real_name, role, user_no, class_id, status, last_login_at, created_at
     FROM users WHERE id = ? LIMIT 1`,
    [id],
  );
}

/**
 * 分页查询用户列表
 * @returns {{list: Array, total: number}}
 */
export async function findList({ page, pageSize, realName, role, userNo }) {
  const where = ['1=1'];
  const params = [];
  if (realName) { where.push('real_name LIKE ?'); params.push(`%${realName}%`); }
  if (role) { where.push('role = ?'); params.push(role); }
  if (userNo) { where.push('user_no LIKE ?'); params.push(`%${userNo}%`); }

  const whereSql = where.join(' AND ');
  const offset = (page - 1) * pageSize;

  const total = (await queryOne(`SELECT COUNT(*) AS c FROM users WHERE ${whereSql}`, params))?.c || 0;
  const list = await query(
    `SELECT u.id, u.username, u.real_name, u.role, u.user_no, u.class_id, u.status, u.last_login_at, u.created_at,
            c.name AS class_name
     FROM users u LEFT JOIN classes c ON u.class_id = c.id
     WHERE ${whereSql}
     ORDER BY u.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { list, total };
}

/**
 * 创建用户
 * @returns {number} 新用户ID
 */
export async function create({ username, passwordHash, realName, role, userNo, classId }) {
  return await insert(
    `INSERT INTO users (username, password_hash, real_name, role, user_no, class_id, status)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [username, passwordHash, realName, role, userNo || null, classId || null],
  );
}

/**
 * 更新用户（不含密码）
 */
export async function updateById(id, { realName, role, userNo, classId, status }) {
  return await update(
    `UPDATE users SET real_name = ?, role = ?, user_no = ?, class_id = ?, status = ? WHERE id = ?`,
    [realName, role, userNo || null, classId || null, status ?? 1, id],
  );
}

/**
 * 更新密码哈希
 */
export async function updatePassword(id, passwordHash) {
  return await update(`UPDATE users SET password_hash = ? WHERE id = ?`, [passwordHash, id]);
}

/**
 * 更新最后登录时间
 */
export async function updateLastLogin(id) {
  return await update(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [id]);
}

/**
 * 逻辑删除用户（status 置 0）
 */
export async function disable(id) {
  return await update(`UPDATE users SET status = 0 WHERE id = ?`, [id]);
}

/**
 * 查询所有班级
 */
export async function findAllClasses() {
  return await query(`SELECT id, name, grade, department FROM classes ORDER BY id`);
}

/**
 * 创建班级
 */
export async function createClass({ name, grade, department }) {
  return await insert(
    `INSERT INTO classes (name, grade, department) VALUES (?, ?, ?)`,
    [name, grade || null, department || null],
  );
}

export default {
  findByUsername, findById, findList, create, updateById, updatePassword,
  updateLastLogin, disable, findAllClasses, createClass,
};