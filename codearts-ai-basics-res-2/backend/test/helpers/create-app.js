// ============================================================
// 测试辅助：构建测试用 Express App（mock 数据库层）
// 
// 策略：使用 jest.unstable_mockModule 将 database.js 全部 mock，
// 然后动态 import 路由模块并挂载到 Express app。
// 不调用 app.listen()，避免端口冲突；由 supertest 直接驱动 app。
//
// 返回 { app, db } —— db 为 mock 的数据库函数集合，测试可配置返回值。
// ============================================================
import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

dotenv.config();

// ---------- Mock 数据库连接层 ----------
// 所有 model 层均通过 database.js 的 query/queryOne/insert/update 访问数据库，
// mock 这些函数即可隔离真实 MySQL，实现纯内存测试。
const dbMock = {
  query: jest.fn().mockResolvedValue([]),
  queryOne: jest.fn().mockResolvedValue(null),
  insert: jest.fn().mockResolvedValue(1),
  update: jest.fn().mockResolvedValue(1),
  testConnection: jest.fn().mockResolvedValue(true),
  closePool: jest.fn().mockResolvedValue(undefined),
  getConnection: jest.fn().mockResolvedValue({
    beginTransaction: jest.fn().mockResolvedValue(undefined),
    commit: jest.fn().mockResolvedValue(undefined),
    rollback: jest.fn().mockResolvedValue(undefined),
    execute: jest.fn().mockResolvedValue([{ insertId: 1, affectedRows: 1 }]),
    query: jest.fn().mockResolvedValue([]),
    release: jest.fn(),
  }),
};

jest.unstable_mockModule('../src/config/database.js', () => ({
  __esModule: true,
  default: {},
  query: dbMock.query,
  queryOne: dbMock.queryOne,
  insert: dbMock.insert,
  update: dbMock.update,
  testConnection: dbMock.testConnection,
  closePool: dbMock.closePool,
  getConnection: dbMock.getConnection,
}));

// ---------- 重置 mock 的辅助函数 ----------
/**
 * 重置所有数据库 mock 到默认值
 */
export function resetDbMock() {
  dbMock.query.mockResolvedValue([]);
  dbMock.queryOne.mockResolvedValue(null);
  dbMock.insert.mockResolvedValue(1);
  dbMock.update.mockResolvedValue(1);
  dbMock.query.mockClear();
  dbMock.queryOne.mockClear();
  dbMock.insert.mockClear();
  dbMock.update.mockClear();
}

export { dbMock };

// ---------- 构建 Express App ----------
let appCache = null;

/**
 * 创建测试用 Express 应用（不启动监听）
 * @returns {Promise<import('express').Express>}
 */
export async function createApp() {
  if (appCache) return appCache;

  // 动态 import（在 mock 生效后）
  const { default: authRoutes } = await import('../../src/routes/auth.routes.js');
  const { default: userRoutes } = await import('../../src/routes/user.routes.js');
  const { default: questionRoutes, bankRouter } = await import('../../src/routes/question.routes.js');
  const { default: paperRoutes } = await import('../../src/routes/paper.routes.js');
  const { default: examRoutes, examRecordRouter, answerRouter } = await import('../../src/routes/exam.routes.js');
  const { default: scoreRoutes, examScoreRouter } = await import('../../src/routes/score.routes.js');
  const { default: adminRoutes } = await import('../../src/routes/admin.routes.js');
  const { notFound, errorHandler } = await import('../../src/middleware/error.middleware.js');

  const app = express();

  // 全局中间件（与 app.js 保持一致，但去除 morgan 日志和 rate-limit 以简化测试）
  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // 健康检查
  app.get('/health', (req, res) =>
    res.json({ code: 0, message: 'ok', data: { status: 'up' } }),
  );

  // 路由挂载（与 app.js 保持一致）
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/question-banks', bankRouter);
  app.use('/api/questions', questionRoutes);
  app.use('/api/papers', paperRoutes);
  app.use('/api/exams', examRoutes);
  app.use('/api/exams', examScoreRouter);
  app.use('/api/exam-records', examRecordRouter);
  app.use('/api/answers', answerRouter);
  app.use('/api/my', scoreRoutes);
  app.use('/api/admin', adminRoutes);

  // 错误处理
  app.use(notFound);
  app.use(errorHandler);

  appCache = app;
  return app;
}