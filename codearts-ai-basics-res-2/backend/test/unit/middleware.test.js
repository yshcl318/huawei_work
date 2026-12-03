// ============================================================
// 单元测试：中间件（middleware.test.js）
// 覆盖：auth.middleware.js / role.middleware.js / error.middleware.js
// 关联需求：NFR-006(JWT鉴权) / NFR-008(接口权限控制/RBAC)
// ============================================================
import { jest } from '@jest/globals';

import { auth, optionalAuth } from '../../src/middleware/auth.middleware.js';
import { role, Roles } from '../../src/middleware/role.middleware.js';
import { notFound, errorHandler } from '../../src/middleware/error.middleware.js';
import { BizError, ErrorCode } from '../../src/utils/response.js';
import { signToken } from '../../src/utils/jwt.js';

// ---- mock 辅助：创建 Express req/res/next ----
function mockReq(headers = {}) {
  return { headers, method: 'GET', originalUrl: '/api/test', ip: '127.0.0.1' };
}

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
  return res;
}

function mockNext() {
  return jest.fn();
}

// ============================================================
// 1. auth.middleware — JWT 鉴权
// ============================================================
describe('middleware/auth.middleware.js — JWT 鉴权', () => {
  describe('auth() 必须鉴权', () => {
    test('无 Authorization 头 → 401 未登录', () => {
      const req = mockReq();
      const res = mockRes();
      const next = mockNext();
      auth(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(401);
      expect(res.body.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(res.body.message).toContain('未登录');
    });

    test('有 Bearer token 且有效 → 调用 next，req.user 被挂载', () => {
      const token = signToken({ userId: 1, role: 'ADMIN', username: 'admin' });
      const req = mockReq({ authorization: `Bearer ${token}` });
      const res = mockRes();
      const next = mockNext();
      auth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user).toEqual({ userId: 1, role: 'ADMIN', username: 'admin' });
    });

    test('无效 token → 401 令牌无效', () => {
      const req = mockReq({ authorization: 'Bearer invalid.token.here' });
      const res = mockRes();
      const next = mockNext();
      auth(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(401);
      expect(res.body.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(res.body.message).toContain('令牌无效');
    });

    test('Authorization 头格式错误（非 Bearer）→ 401', () => {
      const req = mockReq({ authorization: 'Basic abc123' });
      const res = mockRes();
      const next = mockNext();
      auth(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(401);
    });

    test('空 Bearer → 401', () => {
      const req = mockReq({ authorization: 'Bearer ' });
      const res = mockRes();
      const next = mockNext();
      auth(req, res, next);
      expect(res.statusCode).toBe(401);
    });
  });

  describe('optionalAuth() 可选鉴权', () => {
    test('无 token → 放行，req.user 为 null', () => {
      const req = mockReq();
      const res = mockRes();
      const next = mockNext();
      optionalAuth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user).toBeNull();
    });

    test('有效 token → 解析并挂载 req.user', () => {
      const token = signToken({ userId: 5, role: 'STUDENT', username: 'stu' });
      const req = mockReq({ authorization: `Bearer ${token}` });
      const res = mockRes();
      const next = mockNext();
      optionalAuth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user.userId).toBe(5);
      expect(req.user.role).toBe('STUDENT');
    });

    test('无效 token → 放行，req.user 为 null', () => {
      const req = mockReq({ authorization: 'Bearer bad.token' });
      const res = mockRes();
      const next = mockNext();
      optionalAuth(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(req.user).toBeNull();
    });
  });
});

// ============================================================
// 2. role.middleware — RBAC 角色权限
// ============================================================
describe('middleware/role.middleware.js — RBAC 角色权限', () => {
  test('Roles 常量包含三种角色', () => {
    expect(Roles.ADMIN).toBe('ADMIN');
    expect(Roles.TEACHER).toBe('TEACHER');
    expect(Roles.STUDENT).toBe('STUDENT');
  });

  test('用户角色在允许列表中 → 调用 next', () => {
    const req = { user: { userId: 1, role: 'ADMIN' } };
    const res = mockRes();
    const next = mockNext();
    role('ADMIN', 'TEACHER')(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  test('用户角色不在允许列表中 → 403 无权限', () => {
    const req = { user: { userId: 100, role: 'STUDENT' } };
    const res = mockRes();
    const next = mockNext();
    role('ADMIN', 'TEACHER')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe(ErrorCode.FORBIDDEN);
    expect(res.body.message).toContain('无权限');
  });

  test('req.user 不存在（未登录）→ 401', () => {
    const req = { user: null };
    const res = mockRes();
    const next = mockNext();
    role('ADMIN')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  test('单角色校验：仅允许 TEACHER', () => {
    // 教师通过
    const req1 = { user: { role: 'TEACHER' } };
    const res1 = mockRes();
    const next1 = mockNext();
    role('TEACHER')(req1, res1, next1);
    expect(next1).toHaveBeenCalled();

    // 管理员被拒
    const req2 = { user: { role: 'ADMIN' } };
    const res2 = mockRes();
    const next2 = mockNext();
    role('TEACHER')(req2, res2, next2);
    expect(next2).not.toHaveBeenCalled();
    expect(res2.statusCode).toBe(403);
  });

  test('多角色校验：TEACHER 和 STUDENT 均可', () => {
    for (const r of ['TEACHER', 'STUDENT']) {
      const req = { user: { role: r } };
      const res = mockRes();
      const next = mockNext();
      role('TEACHER', 'STUDENT')(req, res, next);
      expect(next).toHaveBeenCalled();
    }
  });
});

// ============================================================
// 3. error.middleware — 统一错误处理
// ============================================================
describe('middleware/error.middleware.js — 统一错误处理', () => {
  test('notFound 返回 404', () => {
    const req = { method: 'GET', originalUrl: '/api/unknown' };
    const res = mockRes();
    notFound(req, res);
    expect(res.statusCode).toBe(404);
    expect(res.body.code).toBe(ErrorCode.NOT_FOUND);
    expect(res.body.message).toContain('接口不存在');
  });

  test('errorHandler 捕获 BizError → 按其 code/httpStatus 返回', () => {
    const err = new BizError(ErrorCode.NOT_FOUND, '资源不存在', 404);
    const res = mockRes();
    errorHandler(err, {}, res, jest.fn());
    expect(res.statusCode).toBe(404);
    expect(res.body.code).toBe(ErrorCode.NOT_FOUND);
    expect(res.body.message).toBe('资源不存在');
  });

  test('errorHandler 捕获 ER_DUP_ENTRY → 409 冲突', () => {
    const err = { code: 'ER_DUP_ENTRY', message: 'Duplicate entry' };
    const res = mockRes();
    errorHandler(err, {}, res, jest.fn());
    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe(ErrorCode.CONFLICT);
  });

  test('errorHandler 捕获未知错误 → 500', () => {
    const err = new Error('unexpected');
    const res = mockRes();
    errorHandler(err, {}, res, jest.fn());
    expect(res.statusCode).toBe(500);
    expect(res.body.code).toBe(ErrorCode.INTERNAL_ERROR);
  });
});