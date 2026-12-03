// ============================================================
// 集成测试：认证模块（auth.test.js）
// 覆盖：POST /auth/login, GET /auth/profile, PUT /auth/change-password, POST /auth/logout
// 关联需求：FR-PUB-001(登录) / FR-PUB-002(修改密码) / FR-PUB-003(退出) / FR-PUB-004(个人信息)
// 关联用例：UC-001 用户登录
// ============================================================
import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp, dbMock, resetDbMock } from '../helpers/create-app.js';
import { adminToken, authHeader } from '../helpers/tokens.js';
import { hashPassword } from '../../src/utils/bcrypt.js';

let app;
let validHash; // 预计算的 bcrypt 哈希

beforeAll(async () => {
  app = await createApp();
  validHash = await hashPassword('Admin@123');
});

beforeEach(() => {
  resetDbMock();
});

// 模拟数据库中的用户记录（queryOne 返回值）
const mockUserRow = {
  id: 1,
  username: 'admin',
  password_hash: '', // 在 beforeAll 中设置
  real_name: '系统管理员',
  role: 'ADMIN',
  user_no: 'A001',
  class_id: null,
  status: 1,
  last_login_at: '2026-10-30 10:00:00',
  created_at: '2026-01-01 00:00:00',
};

beforeAll(async () => {
  mockUserRow.password_hash = validHash;
});

// ============================================================
// POST /api/auth/login — 用户登录
// ============================================================
describe('POST /api/auth/login — 用户登录 (FR-PUB-001, UC-001)', () => {
  test('TC-AUTH-001 登录成功：正确账号密码 → 返回 JWT 令牌', async () => {
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'Admin@123' });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.message).toBe('登录成功');
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.expiresIn).toBeGreaterThan(0);
    expect(res.body.data.user.username).toBe('admin');
    expect(res.body.data.user.role).toBe('ADMIN');
  });

  test('TC-AUTH-002 登录失败：用户不存在 → 401', async () => {
    dbMock.queryOne.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nouser', password: 'any' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe(40101);
    expect(res.body.message).toContain('账号或密码错误');
  });

  test('TC-AUTH-003 登录失败：密码错误 → 401', async () => {
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe(40101);
    expect(res.body.message).toContain('账号或密码错误');
  });

  test('TC-AUTH-004 登录失败：账号被禁用(status=0) → 423', async () => {
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow, status: 0 });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'Admin@123' });

    expect(res.status).toBe(423);
    expect(res.body.code).toBe(42301);
    expect(res.body.message).toContain('禁用');
  });

  test('TC-AUTH-005 登录失败：缺少 username → 400 参数校验', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'Admin@123' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe(40001);
  });

  test('TC-AUTH-006 登录失败：缺少 password → 400 参数校验', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe(40001);
  });
});

// ============================================================
// GET /api/auth/profile — 获取个人信息
// ============================================================
describe('GET /api/auth/profile — 获取个人信息 (FR-PUB-004)', () => {
  test('TC-AUTH-007 成功获取 profile：携带有效 token', async () => {
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow });

    const res = await request(app)
      .get('/api/auth/profile')
      .set(authHeader(adminToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.username).toBe('admin');
    expect(res.body.data.role).toBe('ADMIN');
    expect(res.body.data.realName).toBe('系统管理员');
  });

  test('TC-AUTH-008 获取 profile 失败：无 token → 401', async () => {
    const res = await request(app).get('/api/auth/profile');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe(40101);
  });

  test('TC-AUTH-009 获取 profile 失败：无效 token → 401', async () => {
    const res = await request(app)
      .get('/api/auth/profile')
      .set(authHeader('invalid.token.here'));

    expect(res.status).toBe(401);
    expect(res.body.code).toBe(40101);
  });

  test('TC-AUTH-010 获取 profile 失败：用户不存在 → 404', async () => {
    dbMock.queryOne.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/auth/profile')
      .set(authHeader(adminToken()));

    expect(res.status).toBe(404);
    expect(res.body.code).toBe(40401);
  });
});

// ============================================================
// PUT /api/auth/change-password — 修改密码
// ============================================================
describe('PUT /api/auth/change-password — 修改密码 (FR-PUB-002)', () => {
  test('TC-AUTH-011 修改密码成功：原密码正确', async () => {
    // changePassword 先 findById 再 findByUsername，都返回同一用户
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow });

    const res = await request(app)
      .put('/api/auth/change-password')
      .set(authHeader(adminToken()))
      .send({ oldPassword: 'Admin@123', newPassword: 'NewPass@456' });

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.message).toContain('密码修改成功');
  });

  test('TC-AUTH-012 修改密码失败：原密码错误 → 400', async () => {
    dbMock.queryOne.mockResolvedValue({ ...mockUserRow });

    const res = await request(app)
      .put('/api/auth/change-password')
      .set(authHeader(adminToken()))
      .send({ oldPassword: 'WrongOld', newPassword: 'NewPass@456' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe(40001);
    expect(res.body.message).toContain('原密码错误');
  });

  test('TC-AUTH-013 修改密码失败：新密码过短(<6) → 400', async () => {
    const res = await request(app)
      .put('/api/auth/change-password')
      .set(authHeader(adminToken()))
      .send({ oldPassword: 'Admin@123', newPassword: '123' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe(40001);
  });

  test('TC-AUTH-014 修改密码失败：未登录 → 401', async () => {
    const res = await request(app)
      .put('/api/auth/change-password')
      .send({ oldPassword: 'Admin@123', newPassword: 'NewPass@456' });

    expect(res.status).toBe(401);
  });
});

// ============================================================
// POST /api/auth/logout — 退出登录
// ============================================================
describe('POST /api/auth/logout — 退出登录 (FR-PUB-003)', () => {
  test('TC-AUTH-015 退出成功：携带有效 token', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set(authHeader(adminToken()));

    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.message).toContain('退出成功');
  });

  test('TC-AUTH-016 退出失败：未登录 → 401', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(401);
  });
});