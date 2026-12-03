// ============================================================
// 认证模块路由（auth.routes.js）
// /auth/login /auth/logout /auth/change-password /auth/profile
// ============================================================
import { Router } from 'express';
import authController from '../controllers/auth.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

const router = Router();

// 登录（无需鉴权）
router.post('/login', audit, authController.login);

// 以下接口需鉴权
router.post('/logout', auth, audit, authController.logout);
router.put('/change-password', auth, audit, authController.changePassword);
router.get('/profile', auth, authController.profile);

export default router;