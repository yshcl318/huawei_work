// ============================================================
// 试卷模块路由（paper.routes.js）
// /papers /papers/manual /papers/random /papers/:id
// 权限：教师(TEACHER) 可读写，管理员(ADMIN) 可读
// ============================================================
import { Router } from 'express';
import paperController from '../controllers/paper.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

const router = Router();

router.get('/', auth, role('TEACHER', 'ADMIN'), paperController.list);
router.post('/manual', auth, role('TEACHER'), audit, paperController.manualBuild);
router.post('/random', auth, role('TEACHER'), audit, paperController.randomBuild);
router.get('/:id', auth, role('TEACHER', 'ADMIN'), paperController.detail);
router.put('/:id', auth, role('TEACHER'), audit, paperController.update);
router.delete('/:id', auth, role('TEACHER'), audit, paperController.remove);

export default router;