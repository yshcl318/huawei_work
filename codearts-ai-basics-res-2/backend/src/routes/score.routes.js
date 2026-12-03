// ============================================================
// 成绩统计与学生成绩模块路由（score.routes.js）
// 包含两组路径前缀：
//   /exams/:id/...  → 成绩统计（教师）—— 挂载在 /exams 之后，需在 app.js 中注意顺序
//   /my/...         → 学生成绩查询（学生）
// 为避免与 exam.routes 的 /exams/:id 冲突，成绩统计路由单独挂载在 /exams 前缀下，
// 但路径不重叠（scores/score-distribution/class-comparison/knowledge-analysis/scores/export）
// 默认导出 /my 路由；命名导出 examScoreRouter（挂载在 /exams）
// ============================================================
import { Router } from 'express';
import scoreController from '../controllers/score.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { role } from '../middleware/role.middleware.js';

// ---------- /exams/:id/... 成绩统计（教师） ----------
const examScoreRouter = Router();
examScoreRouter.get('/:id/scores', auth, role('TEACHER', 'ADMIN'), scoreController.listScores);
examScoreRouter.get('/:id/score-distribution', auth, role('TEACHER', 'ADMIN'), scoreController.scoreDistribution);
examScoreRouter.get('/:id/class-comparison', auth, role('TEACHER', 'ADMIN'), scoreController.classComparison);
examScoreRouter.get('/:id/knowledge-analysis', auth, role('TEACHER', 'ADMIN'), scoreController.knowledgeAnalysis);
examScoreRouter.get('/:id/scores/export', auth, role('TEACHER', 'ADMIN'), scoreController.exportScores);

// ---------- /my 学生成绩查询（学生） ----------
const router = Router();
router.get('/scores', auth, role('STUDENT'), scoreController.myScores);
router.get('/scores/:examId', auth, role('STUDENT'), scoreController.myScoreDetail);
router.get('/exam-records', auth, role('STUDENT'), scoreController.myExamRecords);
router.get('/exam-records/:examId/review', auth, role('STUDENT'), scoreController.myReview);

export { examScoreRouter };
export default router;