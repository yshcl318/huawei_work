// ============================================================
// 测试环境全局配置（setup.js）
// 在所有测试执行前运行，负责：
// 1. 注入测试用环境变量（JWT 密钥、数据库等）
// 2. 抑制日志输出噪音
// ============================================================
import { jest } from '@jest/globals';

// ---------- 注入测试环境变量 ----------
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-testing';
process.env.JWT_EXPIRES_IN = '7200';
process.env.LOG_LEVEL = 'error'; // 测试中仅输出 error 级别日志，减少噪音
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'root';
process.env.DB_PASSWORD = 'test';
process.env.DB_NAME = 'exam_db_test';
process.env.CORS_ORIGIN = '*';
process.env.PORT = '3999'; // 测试端口，避免与开发端口冲突

// ---------- Jest 超时设置 ----------
jest.setTimeout(15000);