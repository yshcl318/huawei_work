// ============================================================
// MySQL 数据库连接池配置
// 使用 mysql2/promise 创建连接池，所有查询参数化防 SQL 注入
// ============================================================
import mysql from 'mysql2/promise';
import logger from '../utils/logger.js';

/**
 * 创建 MySQL 连接池
 * - connectionLimit: 连接池大小（由 DB_POOL_SIZE 控制）
 * - waitForConnections: 连接耗尽时排队等待
 * - queueTimeout: 排队超时时间（ms）
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'exam_db',
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_POOL_SIZE || '10', 10),
  queueTimeout: 30000,
  // 字符集
  charset: 'utf8mb4',
  // 时区设置为本地，避免 DATETIME 偏移
  timezone: '+08:00',
  // 支持大数字字段以字符串返回，避免精度丢失
  bigNumberStrings: true,
  // 将 DECIMAL 以字符串返回，避免浮点精度问题
  decimalNumbers: false,
});

/**
 * 执行查询（带参数化）
 * @param {string} sql - SQL 语句，参数用 ? 占位
 * @param {Array} params - 参数数组
 * @returns {Promise<Array>} 查询结果行数组
 */
export async function query(sql, params = []) {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (err) {
    logger.error('SQL 执行失败:', err.message, '| SQL:', sql, '| 参数:', params);
    throw err;
  }
}

/**
 * 执行查询并返回单行
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<Object|null>}
 */
export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

/**
 * 执行 INSERT 并返回插入ID
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<number>} insertId
 */
export async function insert(sql, params = []) {
  try {
    const [result] = await pool.execute(sql, params);
    return result.insertId;
  } catch (err) {
    logger.error('INSERT 失败:', err.message, '| SQL:', sql);
    throw err;
  }
}

/**
 * 执行 UPDATE/DELETE 并返回受影响行数
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<number>} affectedRows
 */
export async function update(sql, params = []) {
  try {
    const [result] = await pool.execute(sql, params);
    return result.affectedRows;
  } catch (err) {
    logger.error('UPDATE/DELETE 失败:', err.message, '| SQL:', sql);
    throw err;
  }
}

/**
 * 获取原始连接池（用于事务）
 * 事务用法：
 *   const conn = await getConnection();
 *   try {
 *     await conn.beginTransaction();
 *     ... await conn.execute(sql, params);
 *     await conn.commit();
 *   } catch (e) {
 *     await conn.rollback();
 *     throw e;
 *   } finally {
 *     conn.release();
 *   }
 */
export async function getConnection() {
  return await pool.getConnection();
}

/**
 * 测试数据库连接
 */
export async function testConnection() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    logger.info('数据库连接成功');
    return true;
  } catch (err) {
    logger.error('数据库连接失败:', err.message);
    return false;
  }
}

/**
 * 关闭连接池（优雅停机）
 */
export async function closePool() {
  await pool.end();
  logger.info('数据库连接池已关闭');
}

export default pool;