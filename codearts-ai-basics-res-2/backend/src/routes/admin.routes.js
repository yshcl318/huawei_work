// ============================================================
// 系统管理模块路由（admin.routes.js）
// /admin/configs /admin/operation-logs /admin/login-logs /admin/backups
// 权限：管理员(ADMIN)
// ============================================================
import { Router } from 'express';
import adminController from '../controllers/admin.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

const router = Router();

router.get('/configs', auth, role('ADMIN'), adminController.getConfigs);
router.put('/configs', auth, role('ADMIN'), audit, adminController.updateConfigs);
router.get('/operation-logs', auth, role('ADMIN'), adminController.operationLogs);
router.get('/login-logs', auth, role('ADMIN'), adminController.loginLogs);
router.get('/backups', auth, role('ADMIN'), adminController.listBackups);
router.post('/backups', auth, role('ADMIN'), audit, adminController.createBackup);

export default router;