// ============================================================
// 系统管理业务逻辑层（admin.service.js）
// 系统配置、操作日志、登录日志、数据备份
// ============================================================
import logModel from '../models/log.model.js';
import { BizError, ErrorCode } from '../utils/response.js';
import logger from '../utils/logger.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);

/**
 * 查询系统配置
 */
export async function getConfigs() {
  return await logModel.findAllConfigs();
}

/**
 * 修改系统配置（键值对）
 */
export async function updateConfigs(configs) {
  for (const [key, value] of Object.entries(configs)) {
    await logModel.setConfig(key, String(value));
  }
  logger.info(`更新系统配置: ${Object.keys(configs).join(', ')}`);
}

/**
 * 查询操作日志
 */
export async function operationLogs(params) {
  return await logModel.findOperationLogs(params);
}

/**
 * 查询登录日志
 */
export async function loginLogs(params) {
  return await logModel.findLoginLogs(params);
}

/**
 * 查询备份记录
 */
export async function listBackups() {
  return await logModel.findBackups();
}

/**
 * 手动数据备份（调用 mysqldump）
 * @param {number} operatorId
 */
export async function createBackup(operatorId) {
  const dbName = process.env.DB_NAME || 'exam_db';
  const dbHost = process.env.DB_HOST || 'localhost';
  const dbUser = process.env.DB_USER || 'root';
  const dbPassword = process.env.DB_PASSWORD || '';
  const fileName = `backup_${dbName}_${Date.now()}.sql`;
  const backupDir = path.join(process.cwd(), 'backups');
  const filePath = path.join(backupDir, fileName);

  // 确保备份目录存在
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  try {
    // 拼接 mysqldump 命令（密码可能含特殊字符，使用 MYSQL_PWD 环境变量更安全）
    const env = { ...process.env, MYSQL_PWD: dbPassword };
    const cmd = `mysqldump -h ${dbHost} -u ${dbUser} ${dbName} > "${filePath}"`;
    await execAsync(cmd, { env, shell: true });

    const stat = fs.statSync(filePath);
    await logModel.addBackup({ fileName, fileSize: stat.size, status: 'SUCCESS', operatorId });
    logger.info(`数据备份成功: ${fileName}`);
    return { fileName, fileSize: stat.size };
  } catch (err) {
    await logModel.addBackup({ fileName, fileSize: 0, status: 'FAILED', operatorId });
    logger.error('数据备份失败:', err.message);
    throw new BizError(ErrorCode.INTERNAL_ERROR, '数据备份失败，请检查 mysqldump 是否可用', 500);
  }
}

export default { getConfigs, updateConfigs, operationLogs, loginLogs, listBackups, createBackup };