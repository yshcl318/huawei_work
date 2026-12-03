/**
 * client.mjs & server.mjs 集成测试
 *
 * 通过 mock fetch 测试 API 调用、错误处理、配置缺失等场景。
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { loadConfig, callApi } from '../client.mjs';
import { handleCreateProject, handleListProjects } from '../server.mjs';
import { ErrorCodes } from '../errors.mjs';

/* ── 辅助函数 ──────────────────────────────────────────── */

/** 解析 MCP 响应中的 JSON payload */
function parsePayload(response) {
  return JSON.parse(response.content[0].text);
}

/** 创建 mock fetch */
function mockFetch(status, body) {
  return async () => ({
    status,
    ok: status >= 200 && status < 300,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  });
}

/** 设置环境变量 */
function setEnv() {
  process.env.CODEARTS_REQ_ENDPOINT = 'https://projectman-ext.cn-north-4.myhuaweicloud.com';
  process.env.CODEARTS_REQ_AK = 'TESTAKID';
  process.env.CODEARTS_REQ_SK = 'TESTSKSECRET';
}

/** 清除环境变量 */
function clearEnv() {
  delete process.env.CODEARTS_REQ_ENDPOINT;
  delete process.env.CODEARTS_REQ_AK;
  delete process.env.CODEARTS_REQ_SK;
}

/* ── loadConfig ───────────────────────────────────────── */

describe('loadConfig', () => {
  beforeEach(() => clearEnv());
  afterEach(() => clearEnv());

  test('所有变量存在时返回 ok', () => {
    setEnv();
    const config = loadConfig();
    assert.ok(config.ok);
    assert.strictEqual(config.ak, 'TESTAKID');
    assert.strictEqual(config.sk, 'TESTSKSECRET');
    assert.strictEqual(config.host, 'projectman-ext.cn-north-4.myhuaweicloud.com');
    assert.strictEqual(config.region, 'cn-north-4');
    assert.strictEqual(config.service, 'projectman');
  });

  test('缺少 ENDPOINT', () => {
    process.env.CODEARTS_REQ_AK = 'ak';
    process.env.CODEARTS_REQ_SK = 'sk';
    const config = loadConfig();
    assert.ok(!config.ok);
    assert.ok(config.missing.includes('CODEARTS_REQ_ENDPOINT'));
  });

  test('缺少 AK', () => {
    process.env.CODEARTS_REQ_ENDPOINT = 'https://example.com';
    process.env.CODEARTS_REQ_SK = 'sk';
    const config = loadConfig();
    assert.ok(!config.ok);
    assert.ok(config.missing.includes('CODEARTS_REQ_AK'));
  });

  test('缺少 SK', () => {
    process.env.CODEARTS_REQ_ENDPOINT = 'https://example.com';
    process.env.CODEARTS_REQ_AK = 'ak';
    const config = loadConfig();
    assert.ok(!config.ok);
    assert.ok(config.missing.includes('CODEARTS_REQ_SK'));
  });

  test('全部缺少', () => {
    const config = loadConfig();
    assert.ok(!config.ok);
    assert.strictEqual(config.missing.length, 3);
  });

  test('endpoint 去尾部斜杠', () => {
    process.env.CODEARTS_REQ_ENDPOINT = 'https://example.com/';
    process.env.CODEARTS_REQ_AK = 'ak';
    process.env.CODEARTS_REQ_SK = 'sk';
    const config = loadConfig();
    assert.strictEqual(config.endpoint, 'https://example.com');
  });
});

/* ── callApi ──────────────────────────────────────────── */

describe('callApi', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    setEnv();
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearEnv();
  });

  test('GET 请求成功', async () => {
    globalThis.fetch = mockFetch(200, { projects: [{ id: '1' }], total: 1 });
    const config = loadConfig();
    const result = await callApi({
      method: 'GET',
      path: '/v4/projects',
      query: { limit: '10' },
      config,
    });
    assert.ok(result.ok);
    assert.strictEqual(result.status, 200);
    assert.deepStrictEqual(result.data, { projects: [{ id: '1' }], total: 1 });
  });

  test('POST 请求成功', async () => {
    globalThis.fetch = mockFetch(200, { project_id: 'abc', project_name: '测试' });
    const config = loadConfig();
    const result = await callApi({
      method: 'POST',
      path: '/v4/project',
      body: { project_name: '测试', project_type: 'scrum' },
      config,
    });
    assert.ok(result.ok);
    assert.strictEqual(result.data.project_id, 'abc');
  });

  test('API 报错透传 error_code', async () => {
    globalThis.fetch = mockFetch(400, { error_code: 'Req.1000001', error_msg: '项目名称已存在' });
    const config = loadConfig();
    const result = await callApi({ method: 'POST', path: '/v4/project', body: {}, config });
    assert.ok(!result.ok);
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, 'Req.1000001');
    assert.strictEqual(payload.error_msg, '项目名称已存在');
    assert.strictEqual(payload.http_status, 400);
  });

  test('401 鉴权失败', async () => {
    globalThis.fetch = mockFetch(401, { error_code: 'APIGW.0301', error_msg: '认证失败' });
    const config = loadConfig();
    const result = await callApi({ method: 'GET', path: '/v4/projects', config });
    assert.ok(!result.ok);
    const payload = parsePayload(result);
    assert.strictEqual(payload.http_status, 401);
  });

  test('500 服务器错误', async () => {
    globalThis.fetch = mockFetch(500, { error_code: 'INTERNAL', error_msg: '内部错误' });
    const config = loadConfig();
    const result = await callApi({ method: 'GET', path: '/v4/projects', config });
    assert.ok(!result.ok);
    const payload = parsePayload(result);
    assert.strictEqual(payload.http_status, 500);
  });

  test('网络异常返回 NETWORK_ERROR', async () => {
    globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    const config = loadConfig();
    const result = await callApi({ method: 'GET', path: '/v4/projects', config });
    assert.ok(!result.ok);
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.NETWORK_ERROR);
  });

  test('响应体非 JSON 返回 NETWORK_ERROR', async () => {
    globalThis.fetch = async () => ({
      status: 200,
      ok: true,
      text: async () => 'not json',
    });
    const config = loadConfig();
    const result = await callApi({ method: 'GET', path: '/v4/projects', config });
    assert.ok(!result.ok);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.NETWORK_ERROR);
  });

  test('无 error_code 的错误响应', async () => {
    globalThis.fetch = mockFetch(403, { some_other_field: 'value' });
    const config = loadConfig();
    const result = await callApi({ method: 'GET', path: '/v4/projects', config });
    assert.ok(!result.ok);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, 'HTTP_403');
    assert.strictEqual(payload.http_status, 403);
  });
});

/* ── handleCreateProject 集成 ─────────────────────────── */

describe('handleCreateProject', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    setEnv();
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearEnv();
  });

  test('成功创建项目', async () => {
    globalThis.fetch = mockFetch(200, {
      project_id: 'proj-123',
      project_num_id: 456,
      project_name: '测试项目',
      project_type: 'scrum',
      user_num_id: 789,
    });
    const result = await handleCreateProject({ project_name: '测试项目', project_type: 'scrum' });
    assert.ok(!result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.project_id, 'proj-123');
    assert.strictEqual(payload.project_num_id, 456);
    assert.strictEqual(payload.project_name, '测试项目');
    assert.strictEqual(payload.project_type, 'scrum');
    assert.strictEqual(payload.user_num_id, 789);
  });

  test('参数校验失败', async () => {
    const result = await handleCreateProject({ project_type: 'scrum' });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.INVALID_ARGUMENTS);
  });

  test('配置缺失', async () => {
    clearEnv();
    const result = await handleCreateProject({ project_name: '项目', project_type: 'scrum' });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.MISSING_CONFIG);
  });

  test('API 报错', async () => {
    globalThis.fetch = mockFetch(400, { error_code: 'Req.1001', error_msg: '名称重复' });
    const result = await handleCreateProject({ project_name: '已存在', project_type: 'scrum' });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, 'Req.1001');
    assert.strictEqual(payload.http_status, 400);
  });

  test('网络异常', async () => {
    globalThis.fetch = async () => { throw new Error('connection refused'); };
    const result = await handleCreateProject({ project_name: '项目', project_type: 'scrum' });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.NETWORK_ERROR);
  });

  test('ipd 项目带 template_id', async () => {
    globalThis.fetch = mockFetch(200, { project_id: 'ipd-1', project_type: 'ipd' });
    const result = await handleCreateProject({
      project_name: 'IPD项目',
      project_type: 'ipd',
      template_id: '10001',
    });
    assert.ok(!result.isError);
  });

  test('ipd 项目缺 template_id', async () => {
    const result = await handleCreateProject({ project_name: 'IPD项目', project_type: 'ipd' });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.INVALID_ARGUMENTS);
  });
});

/* ── handleListProjects 集成 ──────────────────────────── */

describe('handleListProjects', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    setEnv();
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearEnv();
  });

  test('成功查询列表', async () => {
    globalThis.fetch = mockFetch(200, {
      projects: [{ project_id: '1', project_name: 'A' }, { project_id: '2', project_name: 'B' }],
      total: 2,
    });
    const result = await handleListProjects({});
    assert.ok(!result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.projects.length, 2);
    assert.strictEqual(payload.total, 2);
  });

  test('空列表', async () => {
    globalThis.fetch = mockFetch(200, { projects: [], total: 0 });
    const result = await handleListProjects({});
    assert.ok(!result.isError);
    const payload = parsePayload(result);
    assert.deepStrictEqual(payload.projects, []);
    assert.strictEqual(payload.total, 0);
  });

  test('无 total 字段时从 projects 长度推断', async () => {
    globalThis.fetch = mockFetch(200, { projects: [{ id: '1' }] });
    const result = await handleListProjects({});
    assert.ok(!result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.total, 1);
  });

  test('无 projects 字段时返回空数组', async () => {
    globalThis.fetch = mockFetch(200, {});
    const result = await handleListProjects({});
    assert.ok(!result.isError);
    const payload = parsePayload(result);
    assert.deepStrictEqual(payload.projects, []);
    assert.strictEqual(payload.total, 0);
  });

  test('参数校验失败 - offset 非整数倍', async () => {
    const result = await handleListProjects({ offset: 5, limit: 10 });
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.INVALID_ARGUMENTS);
  });

  test('配置缺失', async () => {
    clearEnv();
    const result = await handleListProjects({});
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.MISSING_CONFIG);
  });

  test('API 报错', async () => {
    globalThis.fetch = mockFetch(401, { error_code: 'APIGW.0301', error_msg: '鉴权失败' });
    const result = await handleListProjects({});
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, 'APIGW.0301');
  });

  test('网络异常', async () => {
    globalThis.fetch = async () => { throw new Error('timeout'); };
    const result = await handleListProjects({});
    assert.ok(result.isError);
    const payload = parsePayload(result);
    assert.strictEqual(payload.error_code, ErrorCodes.NETWORK_ERROR);
  });

  test('带查询参数', async () => {
    let capturedUrl = '';
    globalThis.fetch = async (url) => {
      capturedUrl = url;
      return { status: 200, ok: true, text: async () => JSON.stringify({ projects: [], total: 0 }) };
    };
    await handleListProjects({ offset: 20, limit: 20, search: '关键词', project_type: 'scrum' });
    assert.ok(capturedUrl.includes('offset=20'));
    assert.ok(capturedUrl.includes('limit=20'));
    assert.ok(capturedUrl.includes('search='));
    assert.ok(capturedUrl.includes('project_type=scrum'));
  });
});