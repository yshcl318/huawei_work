// ============================================================
// 日志与系统配置数据模型层（log.model.js）
// 封装 operation_logs / login_logs / sys_configs / backups 表查询
// ============================================================
import { query, queryOne, insert, update } from '../config/database.js';

// ---------- 操作日志 ----------

/**
 * 分页查询操作日志
 */
export async function findOperationLogs({ page, pageSize, userId, module, startTime, endTime }) {
  const where = ['1=1'];
  const params = [];
  if (userId) { where.push('user_id = ?'); params.push(userId); }
  if (module) { where.push('module = ?'); params.push(module); }
  if (startTime) { where.push('created_at >= ?'); params.push(startTime); }
  if (endTime) { where.push('created_at <= ?'); params.push(endTime); }
  const whereSql = where.join(' AND ');
  const offset = (page - 1) * pageSize;

  const total = (await queryOne(`SELECT COUNT(*) AS c FROM operation_logs WHERE ${whereSql}`, params))?.c || 0;
  const list = await query(
    `SELECT l.id, l.user_id, l.module, l.action, l.target_id, l.detail, l.ip, l.created_at,
            u.real_name AS user_name
     FROM operation_logs l LEFT JOIN users u ON l.user_id = u.id
     WHERE ${whereSql}
     ORDER BY l.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { list, total };
}

// ---------- 登录日志 ----------

/**
 * 记录登录日志
 */
export async function addLoginLog({ userId, username, ip, isSuccess, failReason }) {
  return await insert(
    `INSERT INTO login_logs (user_id, username, ip, is_success, fail_reason) VALUES (?, ?, ?, ?, ?)`,
    [userId || null, username, ip || null, isSuccess ? 1 : 0, failReason || null],
  );
}

/**
 * 分页查询登录日志
 */
export async function findLoginLogs({ page, pageSize }) {
  const offset = (page - 1) * pageSize;
  const total = (await queryOne(`SELECT COUNT(*) AS c FROM login_logs`))?.c || 0;
  const list = await query(
    `SELECT l.id, l.user_id, l.username, l.ip, l.is_success, l.fail_reason, l.created_at,
            u.real_name AS user_name
     FROM login_logs l LEFT JOIN users u ON l.user_id = u.id
     ORDER BY l.id DESC LIMIT ? OFFSET ?`,
    [pageSize, offset],
  );
  return { list, total };
}

// ---------- 系统配置 ----------

/**
 * 查询所有系统配置
 */
export async function findAllConfigs() {
  return await query(`SELECT id, config_key, config_value, description, updated_at FROM sys_configs ORDER BY id`);
}

/**
 * 按 key 查询配置值
 */
export async function getConfig(key) {
  const row = await queryOne(`SELECT config_value FROM sys_configs WHERE config_key = ?`, [key]);
  return row?.config_value || null;
}

/**
 * 更新配置（UPSERT 语义）
 */
export async function setConfig(key, value, description) {
  const exist = await queryOne(`SELECT id FROM sys_configs WHERE config_key = ?`, [key]);
  if (exist) {
    return await update(`UPDATE sys_configs SET config_value = ? WHERE config_key = ?`, [value, key]);
  }
  return await insert(
    `INSERT INTO sys_configs (config_key, config_value, description) VALUES (?, ?, ?)`,
    [key, value, description || null],
  );
}

// ---------- 备份记录 ----------

/**
 * 查询备份记录
 */
export async function findBackups() {
  return await query(
    `SELECT b.id, b.file_name, b.file_size, b.status, b.operator_id, b.created_at,
            u.real_name AS operator_name
     FROM backups b LEFT JOIN users u ON b.operator_id = u.id
     ORDER BY b.id DESC`,
  );
}

/**
 * 记录备份
 */
export async function addBackup({ fileName, fileSize, status, operatorId }) {
  return await insert(
    `INSERT INTO backups (file_name, file_size, status, operator_id) VALUES (?, ?, ?, ?)`,
    [fileName, fileSize || null, status || 'SUCCESS', operatorId],
  );
}

export default {
  findOperationLogs, addLoginLog, findLoginLogs,
  findAllConfigs, getConfig, setConfig,
  findBackups, addBackup,
};