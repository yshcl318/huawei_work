// ============================================================
// 用户管理模块路由（user.routes.js）
// /users /users/:id /users/import /users/:id/reset-password /classes
// 权限：管理员(ADMIN)
// ============================================================
import { Router } from 'express';
import userController from '../controllers/user.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

const router = Router();

// 班级列表（教师创建题目/试卷时需选择，管理员管理用户时需选择）—— 鉴权即可
router.get('/classes', auth, userController.listClasses);

// 用户管理：仅管理员
router.get('/', auth, role('ADMIN'), userController.list);
router.post('/', auth, role('ADMIN'), audit, userController.create);
router.post('/import', auth, role('ADMIN'), audit, userController.importUsers);
router.get('/:id', auth, role('ADMIN'), userController.detail);
router.put('/:id', auth, role('ADMIN'), audit, userController.update);
router.delete('/:id', auth, role('ADMIN'), audit, userController.remove);
router.put('/:id/reset-password', auth, role('ADMIN'), audit, userController.resetPassword);

export default router;