// ============================================================
// 集成测试：题库管理模块（question.test.js）
// 覆盖：题库CRUD + 题目CRUD + 权限校验
// 关联需求：FR-TEA-001~007(题目管理) / NFR-008(接口权限控制)
// 关联用例：UC-002 新增题目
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
const mockBank = { id: 1, name: 'Java题库', description: 'Java基础', creator_id: 10 };
const mockQuestion = {
  id: 1, bank_id: 1, type: 'SINGLE', content: 'Java是什么类型语言？',
  options: JSON.stringify(['编译型', '解释型', '混合型', '脚本型']),
  answer: 'A', score: 2, difficulty: 1, knowledge_point: 'Java基础', creator_id: 10,
};

/**
 * 按 SQL 内容区分 queryOne 返回值（题库/题目场景）
 */
function setupQuestionMocks(opts = {}) {
  const get = (key, def) => (key in opts ? opts[key] : def);
  dbMock.queryOne.mockImplementation(async (sql) => {
    if (sql.includes('FROM question_banks') && sql.includes('id =')) {
      return get('bank', mockBank);
    }
    if (sql.includes('FROM questions') && sql.includes('id =')) {
      return get('question', mockQuestion);
    }
    if (sql.includes('COUNT(*)')) {
      return { c: get('count', 0) };
    }
    return null;
  });
  dbMock.query.mockImplementation(async (sql) => {
    if (sql.includes('FROM question_banks')) {
      return get('bankList', [mockBank]);
    }
    if (sql.includes('FROM questions')) {
      return get('questionList', [mockQuestion]);
    }
    return [];
  });
  dbMock.insert.mockResolvedValue(get('insertId', 1));
  dbMock.update.mockResolvedValue(1);
}

// ============================================================
// 题库管理
// ============================================================
describe('题库管理 — /api/question-banks', () => {
  describe('GET / — 查询题库列表 (FR-TEA 题库管理)', () => {
    test('TC-Q-001 教师查询题库列表成功', async () => {
      setupQuestionMocks({ bankList: [mockBank, { id: 2, name: 'Python题库' }] });

      const res = await request(app)
        .get('/api/question-banks')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(2);
    });

    test('TC-Q-002 管理员查询题库列表成功（可看全部）', async () => {
      setupQuestionMocks();

      const res = await request(app)
        .get('/api/question-banks')
        .set(authHeader(adminToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
    });

    test('TC-Q-003 学生查询题库 → 403 无权限', async () => {
      const res = await request(app)
        .get('/api/question-banks')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(403);
      expect(res.body.code).toBe(40301);
    });

    test('TC-Q-004 未登录查询题库 → 401', async () => {
      const res = await request(app).get('/api/question-banks');

      expect(res.status).toBe(401);
    });
  });

  describe('POST / — 新增题库', () => {
    test('TC-Q-005 教师新增题库成功', async () => {
      setupQuestionMocks({ insertId: 5 });

      const res = await request(app)
        .post('/api/question-banks')
        .set(authHeader(teacherToken()))
        .send({ name: '新题库', description: '测试题库' });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.id).toBe(5);
    });

    test('TC-Q-006 新增题库缺少 name → 400', async () => {
      const res = await request(app)
        .post('/api/question-banks')
        .set(authHeader(teacherToken()))
        .send({ description: '无名称' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe(40001);
    });

    test('TC-Q-007 学生新增题库 → 403', async () => {
      const res = await request(app)
        .post('/api/question-banks')
        .set(authHeader(studentToken()))
        .send({ name: 'test' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /:id — 删除题库', () => {
    test('TC-Q-008 教师删除题库成功', async () => {
      setupQuestionMocks();

      const res = await request(app)
        .delete('/api/question-banks/1')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
    });

    test('TC-Q-009 删除不存在的题库 → 404', async () => {
      setupQuestionMocks({ bank: null });

      const res = await request(app)
        .delete('/api/question-banks/999')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(40401);
    });
  });
});

// ============================================================
// 题目管理
// ============================================================
describe('题目管理 — /api/questions', () => {
  describe('GET / — 查询题目列表 (FR-TEA-005)', () => {
    test('TC-Q-010 教师查询题目列表成功', async () => {
      setupQuestionMocks({ count: 1, questionList: [mockQuestion] });

      const res = await request(app)
        .get('/api/questions')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.list).toBeDefined();
      expect(res.body.data.total).toBe(1);
    });

    test('TC-Q-011 学生查询题目 → 403', async () => {
      const res = await request(app)
        .get('/api/questions')
        .set(authHeader(studentToken()));

      expect(res.status).toBe(403);
    });
  });

  describe('GET /:id — 查询题目详情 (FR-TEA-005)', () => {
    test('TC-Q-012 教师查询题目详情成功', async () => {
      setupQuestionMocks();

      const res = await request(app)
        .get('/api/questions/1')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.content).toBe('Java是什么类型语言？');
    });

    test('TC-Q-013 查询不存在的题目 → 404', async () => {
      setupQuestionMocks({ question: null });

      const res = await request(app)
        .get('/api/questions/999')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(404);
    });
  });

  describe('POST / — 新增题目 (FR-TEA-001, UC-002)', () => {
    test('TC-Q-014 教师新增单选题成功', async () => {
      setupQuestionMocks({ insertId: 10 });

      const res = await request(app)
        .post('/api/questions')
        .set(authHeader(teacherToken()))
        .send({
          bankId: 1,
          type: 'SINGLE',
          content: '以下哪个是面向对象语言？',
          options: ['Java', 'C', 'HTML', 'CSS'],
          answer: 'A',
          score: 2,
          difficulty: 1,
          knowledgePoint: 'OO基础',
        });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
      expect(res.body.data.id).toBe(10);
    });

    test('TC-Q-015 新增题目缺少 content → 400', async () => {
      const res = await request(app)
        .post('/api/questions')
        .set(authHeader(teacherToken()))
        .send({ bankId: 1, type: 'SINGLE', answer: 'A' });

      expect(res.status).toBe(400);
    });

    test('TC-Q-016 新增题目到不存在的题库 → 404', async () => {
      setupQuestionMocks({ bank: null });

      const res = await request(app)
        .post('/api/questions')
        .set(authHeader(teacherToken()))
        .send({
          bankId: 999, type: 'SINGLE', content: '题干', answer: 'A',
        });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('题库不存在');
    });

    test('TC-Q-017 学生新增题目 → 403', async () => {
      const res = await request(app)
        .post('/api/questions')
        .set(authHeader(studentToken()))
        .send({ bankId: 1, type: 'SINGLE', content: 'x', answer: 'A' });

      expect(res.status).toBe(403);
    });
  });

  describe('PUT /:id — 修改题目 (FR-TEA-006)', () => {
    test('TC-Q-018 教师修改题目成功', async () => {
      setupQuestionMocks();

      const res = await request(app)
        .put('/api/questions/1')
        .set(authHeader(teacherToken()))
        .send({
          bankId: 1, type: 'SINGLE', content: '修改后的题干',
          options: ['A', 'B'], answer: 'B', score: 3, difficulty: 2,
        });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
    });

    test('TC-Q-019 修改不存在的题目 → 404', async () => {
      setupQuestionMocks({ question: null });

      const res = await request(app)
        .put('/api/questions/999')
        .set(authHeader(teacherToken()))
        .send({ bankId: 1, type: 'SINGLE', content: 'x', answer: 'A' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id — 删除题目 (FR-TEA-007)', () => {
    test('TC-Q-020 教师删除题目成功（未被引用）', async () => {
      setupQuestionMocks({ count: 0 }); // isQuestionReferenced 返回 { c: 0 }

      const res = await request(app)
        .delete('/api/questions/1')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(0);
    });

    test('TC-Q-021 删除被试卷引用的题目 → 409 冲突', async () => {
      // findQuestionById 返回题目，isQuestionReferenced 返回 { c: 1 }
      dbMock.queryOne.mockImplementation(async (sql) => {
        if (sql.includes('FROM questions') && sql.includes('id =')) return mockQuestion;
        if (sql.includes('COUNT(*)')) return { c: 1 };
        return null;
      });

      const res = await request(app)
        .delete('/api/questions/1')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(409);
      expect(res.body.code).toBe(40901);
      expect(res.body.message).toContain('已被试卷引用');
    });

    test('TC-Q-022 删除不存在的题目 → 404', async () => {
      setupQuestionMocks({ question: null });

      const res = await request(app)
        .delete('/api/questions/999')
        .set(authHeader(teacherToken()));

      expect(res.status).toBe(404);
    });
  });
});