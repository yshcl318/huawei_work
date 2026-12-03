// ============================================================
// 操作审计日志中间件
// 拦截写操作(POST/PUT/DELETE)，异步记录到 operation_logs 表
// 不阻塞主流程（失败仅记录日志，不影响业务）
// ============================================================
import { query } from '../config/database.js';
import logger from '../utils/logger.js';

/**
 * 模块名推断：根据请求路径第一段推断
 */
function inferModule(path) {
  // path 形如 /api/users/123
  const seg = path.replace(/^\/api\//, '').split('/')[0];
  const map = {
    auth: '认证',
    users: '用户管理',
    'question-banks': '题库管理',
    questions: '题目管理',
    papers: '试卷管理',
    exams: '考试管理',
    'exam-records': '答题',
    answers: '阅卷',
    my: '学生查询',
    admin: '系统管理',
  };
  return map[seg] || seg || '未知';
}

function inferAction(method) {
  return { POST: 'CREATE', PUT: 'UPDATE', DELETE: 'DELETE', GET: 'READ' }[method] || method;
}

/**
 * 审计日志中间件
 * 仅记录写操作，在响应结束后异步写入
 */
export function audit(req, res, next) {
  // 仅对写操作记录
  if (!['POST', 'PUT', 'DELETE'].includes(req.method)) {
    return next();
  }

  // 响应结束后异步记录，不影响业务响应时延
  res.on('finish', () => {
    const userId = req.user?.userId || null;
    const module = inferModule(req.originalUrl || req.path);
    const action = inferAction(req.method);
    // 从路径提取目标ID（最后一段若为数字）
    const segs = (req.originalUrl || req.path).split('/').filter(Boolean);
    const last = segs[segs.length - 1];
    const targetId = /^\d+$/.test(last) ? parseInt(last, 10) : null;

    // 异步写入，失败不抛出
    query(
      `INSERT INTO operation_logs (user_id, module, action, target_id, detail, ip) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        module,
        action,
        targetId,
        JSON.stringify({ url: req.originalUrl, method: req.method, status: res.statusCode }),
        req.ip || null,
      ],
    ).catch((e) => logger.warn('审计日志写入失败:', e.message));
  });

  next();
}

export default audit;