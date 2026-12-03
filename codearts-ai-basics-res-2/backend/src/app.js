// ============================================================
// Express 应用入口（app.js）
// 职责：加载配置 → 装配中间件 → 挂载路由 → 错误处理 → 启动监听
// ============================================================
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import logger from './utils/logger.js';
import { testConnection, closePool } from './config/database.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

// 路由
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import questionRoutes, { bankRouter } from './routes/question.routes.js';
import paperRoutes from './routes/paper.routes.js';
import examRoutes, { examRecordRouter, answerRouter } from './routes/exam.routes.js';
import scoreRoutes, { examScoreRouter } from './routes/score.routes.js';
import adminRoutes from './routes/admin.routes.js';

// 加载环境变量
dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const NODE_ENV = process.env.NODE_ENV || 'development';

// ---------- 全局中间件 ----------
// 安全 HTTP 头
app.use(helmet());

// CORS 跨域
const corsOrigins = (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim());
app.use(cors({
  origin: corsOrigins.length === 1 && corsOrigins[0] === '*' ? true : corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// 请求日志（开发环境）
app.use(morgan(NODE_ENV === 'development' ? 'dev' : 'combined', {
  stream: { write: (msg) => logger.info(msg.trim()) },
}));

// 请求体解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 全局限流（防止暴力请求）
app.use('/api', rateLimit({
  windowMs: 60 * 1000,   // 1 分钟
  max: 300,              // 每分钟最多 300 次
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 42901, message: '请求过于频繁，请稍后再试', data: null },
}));

// ---------- 健康检查 ----------
app.get('/health', (req, res) => res.json({ code: 0, message: 'ok', data: { status: 'up', time: new Date().toISOString() } }));

// ---------- 路由挂载（统一 /api 前缀） ----------
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/question-banks', bankRouter);
app.use('/api/questions', questionRoutes);
app.use('/api/papers', paperRoutes);

// 考试管理 /exams
app.use('/api/exams', examRoutes);
// 成绩统计也挂在 /exams（路径不重叠：/exams/:id/scores 等）
app.use('/api/exams', examScoreRouter);

// 答题模块 /exam-records
app.use('/api/exam-records', examRecordRouter);
// 阅卷-填空复核 /answers
app.use('/api/answers', answerRouter);

// 学生成绩查询 /my
app.use('/api/my', scoreRoutes);

// 系统管理 /admin
app.use('/api/admin', adminRoutes);

// ---------- 错误处理 ----------
app.use(notFound);
app.use(errorHandler);

// ---------- 启动 ----------
async function start() {
  // 测试数据库连接
  const ok = await testConnection();
  if (!ok) {
    logger.error('数据库连接失败，请检查 .env 配置。服务仍将启动，但数据库相关接口将报错。');
  }

  const server = app.listen(PORT, () => {
    logger.info('========== 在线考试系统后端已启动 ==========');
    logger.info(`监听端口: ${PORT}`);
    logger.info(`环境: ${NODE_ENV}`);
    logger.info(`API 基础路径: /api`);
    logger.info(`CORS 允许来源: ${corsOrigins.join(', ')}`);
    logger.info('============================================');
  });

  // 优雅停机
  const shutdown = async (signal) => {
    logger.info(`收到 ${signal}，正在关闭服务...`);
    server.close();
    await closePool();
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  logger.error('服务启动失败:', err);
  process.exit(1);
});

export default app;