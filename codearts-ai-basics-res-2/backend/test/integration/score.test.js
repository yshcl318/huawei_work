// ============================================================
// 集成测试：成绩统计模块（score.test.js）
// 覆盖：成绩列表/成绩分布/班级对比/知识点分析/学生成绩查询
// 关联需求：FR-TEA-021~024(成绩统计) / FR-STU-008~009(学生成绩)
// 关联用例：UC-007 成绩查询 / UC-009 成绩统计
// ============================================================
import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp, dbMock, resetDbMock } from '../helpers/create-app.js';
import { teacherToken, adminToken, studentToken, authHeader } from '../helpers/tokens.js';

let app;

beforeAll(async () => {
  app = await createApp();
});

beforeEach(() => {
  resetDbMock();
});

// ---- mock 数据 ----
const mockScores = [
  { id: 1, exam_id: 1, student_id: 100, total_score: 85, objective_score: 80, subjective_score: 5, rank_in_exam: 1, is_published: 1, real_name: '张三', user_no: 'S001', class_name: '一班' },
  { id: 2, exam_id: 1, student_id: 101, total_score: 72, objective_score: 70, subjective_score: 2, rank_in_exam: 2, is_published: 1, real_name: '李四', user_no: 'S002', class_name: '二班' },
];

const mockStats = {
  total_count: 2,
  average: 78.5,
  max_score: 85,
  min_score: 72,
  pass_count: 2,
};

const mockDistribution = {
  '90-100': 0,
  '80-89': 1,
  '70-79': 1,
  '60-69': 0,
  '0-59': 0,
};

// ============================================================
// 教师成绩统计 — /api/exams/:id/scores 等
// ============================================================
describe('成绩统计（教师）— /api/exams/:id/scores', () => {
  describe('GET /:id/scores — 成绩列表 (FR-TEA-021)', () => {
    test('TC-SC-001 教师查询成绩列表成功', async () => {
      dbMock.query.mockResolvedValue(mockScores);

      const res = await request(app)
        .get('/api/exams/1/scores-distribution') // 先测分布（不冲突）
        .set(authHeader(teacherToken()));
      // 用 scores 路径
      const res2 = await request(app)
        .get('/api/exams/1/scores')
        .set(authHeader(teacherToken()));

      expect(res2.status).toBe(200);
      expect(res2.body.code).toBe(0);
      expect(Array.isArray(res2.body.data)).toBe(true);
    });

    test('TC-SC-002 学生查询成绩列表 → 403', async () => {
      const res = await request(app)
        .get('/api/exams/1/scores')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(403);
    });

    test('TC-SC-003 未登录查询成绩 → 401', async () => {
      const res = await request(app).get('/api/exams/1/scores');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /:id/score-distribution — 成绩分布统计 (FR-TEA-022, UC-009)', () => {
    test('TC-SC-004 教师查询成绩分布成功', async () => {
      // scoreDistribution: queryOne(stats) + query(distribution)
      dbMock.queryOne.mockResolvedValue(mockStats);
      dbMock.query.mockResolvedValue([mockDistribution]);

      const res = await request(app)
        .get('/api/exams/1/score-distribution')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.examId).toBe(1);
      expect(res.body.data.average).toBeDefined();
      expect(res.body.data.passRate).toBeDefined();
      expect(res.body.data.distribution).toBeDefined();
    });

    test('TC-SC-005 管理员查询成绩分布成功', async () => {
      dbMock.queryOne.mockResolvedValue(mockStats);
      dbMock.query.mockResolvedValue([mockDistribution]);

      const res = await request(app)
        .get('/api/exams/1/score-distribution')
        .set(authHeader(adminToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
    });

    test('TC-SC-006 无成绩时分布统计返回默认值', async () => {
      dbMock.queryOne.mockResolvedValue(null);
      dbMock.query.mockResolvedValue([{}]);

      const res = await request(app)
        .get('/api/exams/1/score-distribution')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.data.average).toBe(0);
      expect(res.body.data.passRate).toBe(0);
    });
  });

  describe('GET /:id/class-comparison — 班级对比 (FR-TEA-023)', () => {
    test('TC-SC-007 教师查询班级对比成功', async () => {
      dbMock.query.mockResolvedValue([
        { class_id: 1, class_name: '一班', student_count: 30, average: 82, max_score: 95, min_score: 60, pass_count: 28 },
        { class_id: 2, class_name: '二班', student_count: 28, average: 75, max_score: 90, min_score: 55, pass_count: 25 },
      ]);

      const res = await request(app)
        .get('/api/exams/1/class-comparison')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.length).toBe(2);
    });
  });

  describe('GET /:id/knowledge-analysis — 知识点分析 (FR-TEA-024)', () => {
    test('TC-SC-008 教师查询知识点分析成功', async () => {
      dbMock.query.mockResolvedValue([
        { knowledge_point: 'Java基础', total_count: 50, correct_count: 45, correct_rate: 90 },
        { knowledge_point: 'OO概念', total_count: 30, correct_count: 20, correct_rate: 66.67 },
      ]);

      const res = await request(app)
        .get('/api/exams/1/knowledge-analysis')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.length).toBe(2);
    });
  });
});

// ============================================================
// 学生成绩查询 — /api/my/...
// ============================================================
describe('学生成绩查询 — /api/my', () => {
  describe('GET /my/scores — 我的成绩列表 (FR-STU-009)', () => {
    test('TC-SC-009 学生查询本人成绩列表成功', async () => {
      dbMock.queryOne.mockResolvedValue({ c: 1 });
      dbMock.query.mockResolvedValue([
        { id: 1, exam_id: 1, total_score: 85, objective_score: 80, subjective_score: 5, rank_in_exam: 1, is_published: 1, exam_name: '期中考试' },
      ]);

      const res = await request(app)
        .get('/api/my/scores')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.list).toBeDefined();
      expect(res.body.data.total).toBe(1);
    });

    test('TC-SC-010 教师查询学生成绩 → 403', async () => {
      const res = await request(app)
        .get('/api/my/scores')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(403);
    });

    test('TC-SC-011 未登录查询成绩 → 401', async () => {
      const res = await request(app).get('/api/my/scores');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /my/scores/:examId — 成绩详情 (FR-STU-008, UC-007)', () => {
    test('TC-SC-012 学生查询成绩详情成功（含逐题对错）', async () => {
      // myScoreDetail: findMyScoreDetail(queryOne) + findExamRecord(queryOne) + findAnswersByRecord(query) + findQuestionsByIds(query)
      const mockScoreDetail = {
        id: 1, exam_id: 1, student_id: 100, total_score: 85,
        objective_score: 80, subjective_score: 5, rank_in_exam: 1, is_published: 1,
      };
      const mockExamRecord = { id: 1, exam_id: 1, student_id: 100, status: 'MARKED' };
      const mockAnswers = [
        { id: 1, exam_record_id: 1, question_id: 1, student_answer: 'B', is_correct: 1, scoreC: 2, review_status: 'AUTO' },
      ];
      const mockQuestions = [
        { id: 1, type: 'SINGLE', content: '1+1=?', options: JSON.stringify(['1', '2']), answer: 'B', score: 2 },
      ];

      dbMock.queryOne.mockImplementation(async (sql) => {
        if (sql.includes('FROM scores')) return mockScoreDetail;
        if (sql.includes('FROM exam_records WHERE exam_id')) return mockExamRecord;
        return null;
      });
      dbMock.query.mockImplementation(async (sql) => {
        if (sql.includes('FROM answers')) return mockAnswers;
        if (sql.includes('FROM questions')) return mockQuestions;
        return [];
      });

      const res = await request(app)
        .get('/api/my/scores/1')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.score).toBeDefined();
      expect(res.body.data.answers).toBeDefined();
    });

    test('TC-SC-013 成绩不存在 → 404', async () => {
      dbMock.queryOne.mockResolvedValue(null);

      const res = await request(app)
        .get('/api/my/scores/999')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(404);
    });

    test('TC-SC-014 成绩未发布 → 403', async () => {
      dbMock.queryOne.mockResolvedValue({
        id: 1, exam_id: 1, total_score: 85, is_published: 0,
      });

      const res = await request(app)
        .get('/api/my/scores/1')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('尚未发布');
    });
  });

  describe('GET /my/exam-records — 考试记录列表 (FR-STU-011)', () => {
    test('TC-SC-015 学生查询考试记录成功', async () => {
      dbMock.queryOne.mockResolvedValue({ c: 1 });
      dbMock.query.mockResolvedValue([
        { id: 1, exam_id: 1, status: 'MARKED', exam_name: '期中考试' },
      ]);

      const res = await request(app)
        .get('/api/my/exam-records')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.list).toBeDefined();
    });
  });
});