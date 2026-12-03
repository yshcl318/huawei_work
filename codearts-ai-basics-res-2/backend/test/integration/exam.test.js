// ============================================================
// 集成测试：考试管理模块（exam.test.js）
// 覆盖：考试列表/发布/详情/进入考试/答题暂存/提交/自动阅卷/发布成绩
// 关联需求：FR-TEA-014(发布) / FR-STU-001~006(在线考试) / FR-TEA-018(阅卷)
// 关联用例：UC-004 发布考试 / UC-005 在线答题 / UC-006 自动阅卷
// ============================================================
import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp, dbMock, resetDbMock } from '../helpers/create-app.js';
import { teacherToken, studentToken, adminToken, authHeader } from '../helpers/tokens.js';

let app;

beforeAll(async () => {
  app = await createApp();
});

beforeEach(() => {
  resetDbMock();
});

// ---- mock 数据 ----
const now = new Date();
const futureStart = new Date(now.getTime() - 60000).toISOString();
const futureEnd = new Date(now.getTime() + 3600000).toISOString();

const mockExam = {
  id: 1, paper_id: 1, name: '期中考试',
  start_time: futureStart, end_time: futureEnd,
  duration_minutes: 60, allow_switch_screen: 1, max_switch_count: 3,
  random_order: 0, status: 'IN_PROGRESS', creator_id: 10,
};

const mockPaper = {
  id: 1, name: 'Java试卷', total_score: 100, is_published: 1,
  questions: [
    { question_id: 1, type: 'SINGLE', content: '1+1=?', options: JSON.stringify(['1', '2', '3', '4']), answer: 'B', score: 2, difficulty: 1, knowledge_point: '基础' },
  ],
};

const mockRecord = {
  id: 1, exam_id: 1, student_id: 100, status: 'IN_PROGRESS',
  switch_count: 0, remaining_seconds: 3600,
};

/**
 * 通用 mock 设置：根据 SQL 区分返回值
 */
function setupExamMocks(opts = {}) {
  const get = (key, def) => (key in opts ? opts[key] : def);
  dbMock.queryOne.mockImplementation(async (sql) => {
    // 考试详情
    if (sql.includes('FROM exams WHERE id =')) return get('exam', mockExam);
    // 考试记录
    if (sql.includes('FROM exam_records WHERE exam_id = ? AND student_id')) return get('record', null);
    // 答卷详情（getOwnedRecord 中直接查库）
    if (sql.includes('FROM exam_records WHERE id = ?')) return get('recordDetail', mockRecord);
    // 试卷基础信息
    if (sql.includes('FROM papers') && sql.includes('id =')) return get('paper', mockPaper);
    // COUNT 查询
    if (sql.includes('COUNT(*)')) return { c: get('count', 0) };
    // 切屏次数
    if (sql.includes('switch_count FROM')) return { switch_count: get('switchCount', 1) };
    return null;
  });
  dbMock.query.mockImplementation(async (sql) => {
    // 考试班级
    if (sql.includes('FROM exam_classes')) return [{ class_id: 1 }];
    // 考试列表
    if (sql.includes('FROM exams e')) return get('examList', [mockExam]);
    // 试卷题目
    if (sql.includes('FROM papers') || sql.includes('paper_questions')) return get('paperQuestions', []);
    // 答题明细
    if (sql.includes('FROM answers')) return get('answers', []);
    // 学生记录
    if (sql.includes('FROM exam_records er')) return get('studentRecords', [mockRecord]);
    return [];
  });
  dbMock.insert.mockResolvedValue(get('insertId', 1));
  dbMock.update.mockResolvedValue(1);
}

// ============================================================
// GET /api/exams — 考试列表
// ============================================================
describe('GET /api/exams — 考试列表 (FR-STU-001 / FR-TEA)', () => {
  test('TC-EX-001 教师查询考试列表成功', async () => {
    setupExamMocks({ examList: [mockExam], count: 1 });

    const res = await request(app)
      .get('/api/exams')
      .set(authHeader(teacherToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.list).toBeDefined();
  });

  test('TC-EX-002 学生查询可用考试列表成功', async () => {
    setupExamMocks({ examList: [mockExam], count: 1 });

    const res = await request(app)
      .get('/api/exams')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
  });

  test('TC-EX-003 管理员查询考试列表 → 403（仅教师/学生）', async () => {
    const res = await request(app)
      .get('/api/exams')
      .set(authHeader(adminToken()));

    expect(res.status).toBe(403);
  });

  test('TC-EX-004 未登录查询考试 → 401', async () => {
    const res = await request(app).get('/api/exams');
    expect(res.status).toBe(401);
  });
});

// ============================================================
// POST /api/exams/publish — 发布考试
// ============================================================
describe('POST /api/exams/publish — 发布考试 (FR-TEA-014, UC-004)', () => {
  const validPublishBody = {
    paperId: 1,
    name: '2026期中考试',
    classIds: [1, 2],
    startTime: '2026-12-01 09:00:00',
    endTime: '2026-12-01 11:00:00',
    durationMinutes: 120,
  };

  test('TC-EX-005 教师发布考试成功', async () => {
    setupExamMocks({ insertId: 10 });

    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(teacherToken()))
      .send(validPublishBody);

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.examId).toBeDefined();
  });

  test('TC-EX-006 发布考试缺少 paperId → 400', async () => {
    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(teacherToken()))
      .send({ ...validPublishBody, paperId: undefined });

    expect(res.status).toBe(400);
  });

  test('TC-EX-007 发布考试缺少 classIds → 400', async () => {
    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(teacherToken()))
      .send({ ...validPublishBody, classIds: undefined });

    expect(res.status).toBe(400);
  });

  test('TC-EX-008 发布考试时间非法(开始>结束) → 400', async () => {
    setupExamMocks();

    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(teacherToken()))
      .send({
        ...validPublishBody,
        startTime: '2026-12-01 11:00:00',
        endTime: '2026-12-01 09:00:00',
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('开始时间必须早于结束时间');
  });

  test('TC-EX-009 发布考试试卷不存在 → 404', async () => {
    setupExamMocks({ paper: null });

    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(teacherToken()))
      .send(validPublishBody);

    expect(res.status).toBe(404);
    expect(res.body.message).toContain('试卷不存在');
  });

  test('TC-EX-010 学生发布考试 → 403', async () => {
    const res = await request(app)
      .post('/api/exams/publish')
      .set(authHeader(studentToken()))
      .send(validPublishBody);

    expect(res.status).toBe(403);
  });
});

// ============================================================
// POST /api/exams/:id/enter — 进入考试
// ============================================================
describe('POST /api/exams/:id/enter — 进入考试 (FR-STU-002, UC-005)', () => {
  test('TC-EX-011 学生进入考试成功（首次，创建记录）', async () => {
    // 首次进入：findExamRecord 第一次返回 null，创建后第二次返回 mockRecord
    let recordCallCount = 0;
    dbMock.queryOne.mockImplementation(async (sql) => {
      if (sql.includes('FROM exams WHERE id =')) return mockExam;
      if (sql.includes('FROM exam_records WHERE exam_id = ? AND student_id')) {
        recordCallCount++;
        return recordCallCount === 1 ? null : mockRecord;
      }
      if (sql.includes('FROM papers') && sql.includes('id =')) return mockPaper;
      if (sql.includes('COUNT(*)')) return { c: 0 };
      return null;
    });
    dbMock.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM exam_classes')) return [{ class_id: 1 }];
      if (sql.includes('FROM papers') || sql.includes('paper_questions')) return mockPaper.questions;
      if (sql.includes('FROM answers')) return [];
      return [];
    });
    dbMock.insert.mockResolvedValue(1);
    dbMock.update.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/exams/1/enter')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.examRecordId).toBeDefined();
    expect(res.body.data.questions).toBeDefined();
  });

  test('TC-EX-012 学生进入考试成功（断点续考，已有记录）', async () => {
    setupExamMocks({
      record: mockRecord,   // 已有进行中记录
      paperQuestions: mockPaper.questions,
    });

    const res = await request(app)
      .post('/api/exams/1/enter')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
  });

  test('TC-EX-013 已交卷再次进入 → 409', async () => {
    setupExamMocks({
      record: { ...mockRecord, status: 'SUBMITTED' },
    });

    const res = await request(app)
      .post('/api/exams/1/enter')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(409);
    expect(res.body.message).toContain('已交卷');
  });

  test('TC-EX-014 考试不存在 → 404', async () => {
    setupExamMocks({ exam: null });

    const res = await request(app)
      .post('/api/exams/999/enter')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(404);
  });

  test('TC-EX-015 教师进入考试 → 403（仅学生）', async () => {
    const res = await request(app)
      .post('/api/exams/1/enter')
      .set(authHeader(teacherToken()));

    expect(res.status).toBe(403);
  });
});

// ============================================================
// POST /api/exam-records/:id/submit — 提交试卷
// ============================================================
describe('POST /api/exam-records/:id/submit — 提交试卷 (FR-STU-005)', () => {
  test('TC-EX-016 学生提交试卷成功', async () => {
    setupExamMocks({
      studentRecords: [mockRecord],
      recordDetail: mockRecord,
    });

    const res = await request(app)
      .post('/api/exam-records/1/submit')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.message).toContain('提交成功');
  });

  test('TC-EX-017 重复提交 → 409', async () => {
    setupExamMocks({
      studentRecords: [{ ...mockRecord, status: 'SUBMITTED' }],
      recordDetail: { ...mockRecord, status: 'SUBMITTED' },
    });

    const res = await request(app)
      .post('/api/exam-records/1/submit')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(409);
  });

  test('TC-EX-018 教师提交试卷 → 403', async () => {
    const res = await request(app)
      .post('/api/exam-records/1/submit')
      .set(authHeader(teacherToken()));

    expect(res.status).toBe(403);
  });
});

// ============================================================
// POST /api/exams/:id/auto-mark — 自动阅卷
// ============================================================
describe('POST /api/exams/:id/auto-mark — 自动阅卷 (FR-TEA-018, UC-006)', () => {
  test('TC-EX-019 教师触发自动阅卷成功', async () => {
    // autoMark 需要 findSubmittedRecords, findExamById, findPaperById, findAnswersByRecord
    dbMock.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM exam_records') && sql.includes('SUBMITTED')) {
        return [{ id: 1, exam_id: 1, student_id: 100, status: 'SUBMITTED' }]; // 已提交答卷
      }
      if (sql.includes('FROM answers')) return []; // 答题明细
      if (sql.includes('FROM papers') || sql.includes('paper_questions')) return []; // 试卷题目
      return [];
    });
    dbMock.queryOne.mockImplementation(async (sql) => {
      if (sql.includes('FROM exams WHERE id =')) return mockExam;
      if (sql.includes('FROM papers')) return mockPaper;
      if (sql.includes('COUNT(*)')) return { c: 0 };
      return null;
    });
    dbMock.update.mockResolvedValue(1);
    dbMock.insert.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/exams/1/auto-mark')
      .set(authHeader(teacherToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.markedCount).toBeDefined();
  });

  test('TC-EX-020 学生触发阅卷 → 403', async () => {
    const res = await request(app)
      .post('/api/exams/1/auto-mark')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(403);
  });
});

// ============================================================
// POST /api/exams/:id/publish-score — 发布成绩
// ============================================================
describe('POST /api/exams/:id/publish-score — 发布成绩 (FR-TEA-020)', () => {
  test('TC-EX-021 教师发布成绩成功', async () => {
    dbMock.query.mockImplementation(async (sql) => {
      if (sql.includes('SUBMITTED')) return []; // 无已提交答卷
      return [];
    });
    dbMock.update.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/exams/1/publish-score')
      .set(authHeader(teacherToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
  });

  test('TC-EX-022 学生发布成绩 → 403', async () => {
    const res = await request(app)
      .post('/api/exams/1/publish-score')
      .set(authHeader(studentToken()));

    expect(res.status).toBe(403);
  });
});