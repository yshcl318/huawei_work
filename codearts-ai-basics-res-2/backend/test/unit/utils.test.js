// ============================================================
// 单元测试：工具函数（utils.test.js）
// 覆盖：response.js / validator.js / jwt.js / bcrypt.js
// 关联需求：FR-PUB-001(登录/JWT) / NFR-006(JWT鉴权) / NFR-007(密码加密)
// ============================================================
import { jest } from '@jest/globals';
import request from 'supertest';

// ---- response.js ----
import { success, fail, pageResult, BizError, ErrorCode } from '../../src/utils/response.js';

// ---- validator.js ----
import { validate, schemas } from '../../src/utils/validator.js';
import Joi from 'joi';

// ---- jwt.js ----
import { signToken, verifyToken, getExpiresIn } from '../../src/utils/jwt.js';

// ---- bcrypt.js ----
import { hashPassword, comparePassword } from '../../src/utils/bcrypt.js';

// ============================================================
// 1. response.js — 统一响应格式
// ============================================================
describe('utils/response.js — 统一响应格式', () => {
  // 辅助：创建 mock res
  const mockRes = () => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(data) { this.body = data; return this; },
    };
    return res;
  };

  describe('ErrorCode 枚举', () => {
    test('SUCCESS 为 0', () => {
      expect(ErrorCode.SUCCESS).toBe(0);
    });
    test('业务错误码为非零整数', () => {
      expect(ErrorCode.BAD_REQUEST).toBe(40001);
      expect(ErrorCode.UNAUTHORIZED).toBe(40101);
      expect(ErrorCode.FORBIDDEN).toBe(40301);
      expect(ErrorCode.NOT_FOUND).toBe(40401);
      expect(ErrorCode.CONFLICT).toBe(40901);
      expect(ErrorCode.LOCKED).toBe(42301);
      expect(ErrorCode.INTERNAL_ERROR).toBe(50000);
    });
  });

  describe('BizError 业务异常', () => {
    test('正确设置 name/code/httpStatus', () => {
      const err = new BizError(ErrorCode.NOT_FOUND, '资源不存在', 404);
      expect(err).toBeInstanceOf(Error);
      expect(err.name).toBe('BizError');
      expect(err.code).toBe(40401);
      expect(err.message).toBe('资源不存在');
      expect(err.httpStatus).toBe(404);
    });
    test('默认 httpStatus 为 400', () => {
      const err = new BizError(ErrorCode.BAD_REQUEST, '参数错误');
      expect(err.httpStatus).toBe(400);
    });
  });

  describe('success() 成功响应', () => {
    test('返回标准成功结构 {code:0, message, data}', () => {
      const res = mockRes();
      success(res, '操作成功', { id: 1 });
      expect(res.body).toEqual({ code: 0, message: '操作成功', data: { id: 1 } });
    });
    test('默认 message 和 data', () => {
      const res = mockRes();
      success(res);
      expect(res.body).toEqual({ code: 0, message: '操作成功', data: null });
    });
  });

  describe('fail() 失败响应', () => {
    test('返回标准失败结构并设置 HTTP 状态码', () => {
      const res = mockRes();
      fail(res, ErrorCode.UNAUTHORIZED, '未登录', null, 401);
      expect(res.statusCode).toBe(401);
      expect(res.body).toEqual({ code: 40101, message: '未登录', data: null });
    });
    test('默认 httpStatus 为 200', () => {
      const res = mockRes();
      fail(res, ErrorCode.BAD_REQUEST, '参数错误');
      expect(res.statusCode).toBe(200);
    });
  });

  describe('pageResult() 分页封装', () => {
    test('返回 {list, total, page, pageSize}', () => {
      const result = pageResult([1, 2, 3], 100, 1, 10);
      expect(result).toEqual({ list: [1, 2, 3], total: 100, page: 1, pageSize: 10 });
    });
  });
});

// ============================================================
// 2. validator.js — 参数校验
// ============================================================
describe('utils/validator.js — 参数校验', () => {
  describe('validate() 函数', () => {
    const schema = Joi.object({
      username: Joi.string().required(),
      password: Joi.string().min(6).required(),
    });

    test('校验通过返回转换后的数据', () => {
      const data = validate({ username: 'admin', password: '123456' }, schema, '登录参数');
      expect(data).toEqual({ username: 'admin', password: '123456' });
    });

    test('校验失败抛出 BizError(40001)', () => {
      expect(() => validate({ username: 'admin' }, schema, '登录参数')).toThrow(BizError);
      try {
        validate({ username: 'admin' }, schema);
      } catch (err) {
        expect(err.code).toBe(ErrorCode.BAD_REQUEST);
        expect(err.message).toContain('校验失败');
      }
    });

    test('stripUnknown 去除未定义字段', () => {
      const data = validate({ username: 'admin', password: '123456', extra: 'xxx' }, schema);
      expect(data).not.toHaveProperty('extra');
    });

    test('convert 自动类型转换', () => {
      const numSchema = Joi.object({ id: Joi.number().integer() });
      const data = validate({ id: '123' }, numSchema);
      expect(data.id).toBe(123);
    });
  });

  describe('schemas 通用 Schema 片段', () => {
    test('role 仅允许 ADMIN/TEACHER/STUDENT', () => {
      expect(schemas.role.validate('ADMIN').error).toBeUndefined();
      expect(schemas.role.validate('TEACHER').error).toBeUndefined();
      expect(schemas.role.validate('STUDENT').error).toBeUndefined();
      expect(schemas.role.validate('GUEST').error).toBeDefined();
    });

    test('questionType 仅允许 SINGLE/MULTIPLE/JUDGE/FILL', () => {
      expect(schemas.questionType.validate('SINGLE').error).toBeUndefined();
      expect(schemas.questionType.validate('FILL').error).toBeUndefined();
      expect(schemas.questionType.validate('ESSAY').error).toBeDefined();
    });

    test('difficulty 仅允许 1/2/3', () => {
      expect(schemas.difficulty.validate(1).error).toBeUndefined();
      expect(schemas.difficulty.validate(3).error).toBeUndefined();
      expect(schemas.difficulty.validate(4).error).toBeDefined();
      expect(schemas.difficulty.validate(0).error).toBeDefined();
    });

    test('pagination 带默认值', () => {
      const { value } = schemas.pagination.page.validate(undefined);
      expect(value).toBe(1);
    });
  });
});

// ============================================================
// 3. jwt.js — JWT 签发与校验
// ============================================================
describe('utils/jwt.js — JWT 签发与校验', () => {
  test('signToken 返回字符串令牌', () => {
    const token = signToken({ userId: 1, role: 'ADMIN', username: 'admin' });
    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3); // JWT 三段式
  });

  test('verifyToken 正确解析 payload', () => {
    const payload = { userId: 10, role: 'TEACHER', username: 'teacher01' };
    const token = signToken(payload);
    const decoded = verifyToken(token);
    expect(decoded.userId).toBe(10);
    expect(decoded.role).toBe('TEACHER');
    expect(decoded.username).toBe('teacher01');
    expect(decoded.iat).toBeDefined();
    expect(decoded.exp).toBeDefined();
  });

  test('verifyToken 对无效令牌抛出错误', () => {
    expect(() => verifyToken('invalid.token.here')).toThrow();
    expect(() => verifyToken('')).toThrow();
  });

  test('verifyToken 对篡改的令牌抛出错误', () => {
    const token = signToken({ userId: 1, role: 'ADMIN' });
    const tampered = token.slice(0, -5) + 'XXXXX';
    expect(() => verifyToken(tampered)).toThrow();
  });

  test('getExpiresIn 返回正整数', () => {
    const expires = getExpiresIn();
    expect(typeof expires).toBe('number');
    expect(expires).toBeGreaterThan(0);
  });
});

// ============================================================
// 4. bcrypt.js — 密码哈希与比对
// ============================================================
describe('utils/bcrypt.js — 密码哈希与比对', () => {
  test('hashPassword 返回 bcrypt 哈希字符串', async () => {
    const hash = await hashPassword('mypassword');
    expect(typeof hash).toBe('string');
    expect(hash).not.toBe('mypassword');
    expect(hash.length).toBeGreaterThan(20);
  });

  test('comparePassword 正确密码返回 true', async () => {
    const hash = await hashPassword('correct123');
    const result = await comparePassword('correct123', hash);
    expect(result).toBe(true);
  });

  test('comparePassword 错误密码返回 false', async () => {
    const hash = await hashPassword('correct123');
    const result = await comparePassword('wrong456', hash);
    expect(result).toBe(false);
  });

  test('相同密码两次哈希结果不同（加盐）', async () => {
    const hash1 = await hashPassword('samepass');
    const hash2 = await hashPassword('samepass');
    expect(hash1).not.toBe(hash2);
    // 但都能匹配原密码
    expect(await comparePassword('samepass', hash1)).toBe(true);
    expect(await comparePassword('samepass', hash2)).toBe(true);
  });
});