// ============================================================
// 数据库初始化脚本（init-db.js）
// 功能：
//   1. 读取 design/database-ddl.sql 执行建表
//   2. 重新生成管理员密码哈希（admin123）并更新
//   3. 打印初始化结果
// 用法：npm run init-db
// ============================================================
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DB_PORT || '3306', 10);
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'exam_db';

// DDL 文件路径（位于项目根 design 目录）
const DDL_PATH = path.resolve(__dirname, '../../design/database-ddl.sql');

/**
 * 按分号拆分 SQL 脚本为可执行语句
 * 简单处理：按 ";" 切分，过滤空语句与纯注释
 */
function splitSql(sql) {
  // 移除行注释
  const cleaned = sql.replace(/--.*$/gm, '');
  const statements = cleaned.split(';').map((s) => s.trim()).filter((s) => s.length > 0);
  return statements;
}

async function init() {
  console.log('========== 数据库初始化开始 ==========');
  console.log(`目标数据库: ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}`);

  // 1. 先连接 MySQL（不指定数据库），创建数据库
  const conn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
  });

  try {
    // 2. 读取 DDL
    if (!fs.existsSync(DDL_PATH)) {
      throw new Error(`DDL 文件不存在: ${DDL_PATH}`);
    }
    const ddl = fs.readFileSync(DDL_PATH, 'utf-8');
    console.log(`已读取 DDL: ${DDL_PATH}`);

    // 3. 执行 DDL（multipleStatements 已开启，可直接执行整段）
    await conn.query(ddl);
    console.log('✓ 建表完成（15 张表）');

    // 4. 重新生成管理员密码哈希（admin123）
    const hash = await bcrypt.hash('admin123', 10);
    await conn.query(`UPDATE ${DB_NAME}.users SET password_hash = ? WHERE username = 'admin'`, [hash]);
    console.log('✓ 管理员密码已重置为: admin123');

    // 5. 打印表清单
    const [tables] = await conn.query(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`,
      [DB_NAME],
    );
    console.log(`\n当前表清单（${tables.length} 张）:`);
    for (const t of tables) {
      console.log(`  - ${t.TABLE_NAME}`);
    }

    console.log('\n========== 数据库初始化成功 ==========');
    console.log('默认账号: admin / admin123 (ADMIN)');
    console.log('现在可以启动服务: npm start');
  } catch (err) {
    console.error('\n✗ 初始化失败:', err.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
}

init();