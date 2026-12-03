// ============================================================
// 考试模块路由（exam.routes.js）
// 包含三组路径前缀：
//   /exams          → 考试管理 + 阅卷(auto-mark/publish-score)
//   /exam-records   → 答题模块(暂存/提交/切屏)
//   /answers        → 填空题人工复核
// 默认导出 /exams 路由；命名导出 examRecordRouter / answerRouter
// ============================================================
import { Router } from 'express';
import examController from '../controllers/exam.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';
import { audit } from '../middleware/audit.middleware.js';

// ---------- /exams 路由 ----------
const router = Router();

// 考试列表：教师/学生均可（学生看可用考试，教师看发布的考试）
router.get('/', auth, role('TEACHER', 'STUDENT'), examController.list);
// 发布考试：教师
router.post('/publish', auth, role('TEACHER'), audit, examController.publish);

router.get('/:id', auth, role('TEACHER', 'STUDENT'), examController.detail);
// 进入考试：学生
router.post('/:id/enter', auth, role('STUDENT'), audit, examController.enter);
// 实时监控：教师
router.get('/:id/monitor', auth, role('TEACHER'), examController.monitor);
// 强制交卷：教师
router.post('/:id/force-submit', auth, role('TEACHER'), audit, examController.forceSubmit);
// 延长考试时间：教师
router.put('/:id/extend-time', auth, role('TEACHER'), audit, examController.extendTime);

// 阅卷管理：教师
router.post('/:id/auto-mark', auth, role('TEACHER'), audit, examController.autoMark);
router.post('/:id/publish-score', auth, role('TEACHER'), audit, examController.publishScore);

// ---------- /exam-records 路由（答题模块） ----------
const examRecordRouter = Router();
// 答题暂存：学生
examRecordRouter.post('/:examRecordId/answer', auth, role('STUDENT'), examController.saveAnswer);
// 提交试卷：学生
examRecordRouter.post('/:examRecordId/submit', auth, role('STUDENT'), audit, examController.submit);
// 切屏上报：学生
examRecordRouter.post('/:examRecordId/switch-screen', auth, role('STUDENT'), examController.switchScreen);

// ---------- /answers 路由（填空题人工复核） ----------
const answerRouter = Router();
answerRouter.put('/:id/review', auth, role('TEACHER'), audit, examController.reviewAnswer);

export { examRecordRouter, answerRouter };
export default router;