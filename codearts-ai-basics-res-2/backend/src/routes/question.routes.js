// ============================================================
// 题库与题目模块路由（question.routes.js）
// 两组路径前缀：
//   /question-banks → 题库管理
//   /questions      → 题目管理
// 默认导出题目路由；命名导出 bankRouter（题库路由）
// 权限：教师(TEACHER) 可读写，管理员(ADMIN) 可读
// ============================================================
import { Router } from 'express';
import questionController from '../controllers/question.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

// ---------- 题库路由（挂载在 /api/question-banks） ----------
const bankRouter = Router();
bankRouter.get('/', auth, role('TEACHER', 'ADMIN'), questionController.listBanks);
bankRouter.post('/', auth, role('TEACHER'), audit, questionController.createBank);
bankRouter.delete('/:id', auth, role('TEACHER'), audit, questionController.deleteBank);

// ---------- 题目路由（挂载在 /api/questions） ----------
const router = Router();
router.get('/', auth, role('TEACHER', 'ADMIN'), questionController.listQuestions);
router.get('/:id', auth, role('TEACHER', 'ADMIN'), questionController.getQuestion);
router.post('/', auth, role('TEACHER'), audit, questionController.createQuestion);
router.post('/import', auth, role('TEACHER'), audit, questionController.importQuestions);
router.put('/:id', auth, role('TEACHER'), audit, questionController.updateQuestion);
router.delete('/:id', auth, role('TEACHER'), audit, questionController.deleteQuestion);

export { bankRouter };
export default router;