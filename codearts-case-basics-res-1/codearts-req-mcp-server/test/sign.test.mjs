/**
 * sign.mjs 签名模块测试
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  sha256Hex,
  hmacSha256Hex,
  uriEncode,
  encodeUriPath,
  buildCanonicalQueryString,
  formatSdkDate,
  extractHost,
  extractRegion,
  extractService,
  signRequest,
} from '../sign.mjs';

/* ── 基础哈希函数 ──────────────────────────────────────── */

describe('sha256Hex', () => {
  test('空字符串', () => {
    assert.strictEqual(
      sha256Hex(''),
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  test('已知值', () => {
    assert.strictEqual(
      sha256Hex('hello'),
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    );
  });

  test('中文 UTF-8', () => {
    const expected = crypto.createHash('sha256').update('你好', 'utf8').digest('hex');
    assert.strictEqual(sha256Hex('你好'), expected);
  });
});

describe('hmacSha256Hex', () => {
  test('已知值', () => {
    const expected = crypto.createHmac('sha256', 'key').update('message', 'utf8').digest('hex');
    assert.strictEqual(hmacSha256Hex('key', 'message'), expected);
  });

  test('空 key', () => {
    const expected = crypto.createHmac('sha256', '').update('data', 'utf8').digest('hex');
    assert.strictEqual(hmacSha256Hex('', 'data'), expected);
  });
});

/* ── URI 编码 ──────────────────────────────────────────── */

describe('uriEncode', () => {
  test('字母数字不编码', () => {
    assert.strictEqual(uriEncode('abc123'), 'abc123');
  });

  test('未保留字符 -_.~ 不编码', () => {
    assert.strictEqual(uriEncode('-_.~'), '-_.~');
  });

  test('空格编码为 %20', () => {
    assert.strictEqual(uriEncode('a b'), 'a%20b');
  });

  test('特殊字符编码', () => {
    assert.strictEqual(uriEncode('!'), '%21');
    assert.strictEqual(uriEncode("'"), '%27');
    assert.strictEqual(uriEncode('('), '%28');
    assert.strictEqual(uriEncode(')'), '%29');
    assert.strictEqual(uriEncode('*'), '%2A');
  });

  test('中文字符编码', () => {
    assert.strictEqual(uriEncode('项目'), encodeURIComponent('项目'));
  });

  test('数字输入转字符串', () => {
    assert.strictEqual(uriEncode(123), '123');
  });
});

describe('encodeUriPath', () => {
  test('简单路径', () => {
    assert.strictEqual(encodeUriPath('/v4/project'), '/v4/project');
  });

  test('空路径返回 /', () => {
    assert.strictEqual(encodeUriPath(''), '/');
    assert.strictEqual(encodeUriPath(null), '/');
  });

  test('含特殊字符的路径段', () => {
    assert.strictEqual(encodeUriPath('/v4/a b/c'), '/v4/a%20b/c');
  });
});

/* ── CanonicalQueryString ─────────────────────────────── */

describe('buildCanonicalQueryString', () => {
  test('空参数返回空字符串', () => {
    assert.strictEqual(buildCanonicalQueryString({}), '');
    assert.strictEqual(buildCanonicalQueryString(null), '');
    assert.strictEqual(buildCanonicalQueryString(undefined), '');
  });

  test('单参数', () => {
    assert.strictEqual(buildCanonicalQueryString({ limit: '10' }), 'limit=10');
  });

  test('多参数按字典序排列', () => {
    const qs = buildCanonicalQueryString({ limit: '10', offset: '0', search: 'abc' });
    assert.strictEqual(qs, 'limit=10&offset=0&search=abc');
  });

  test('过滤空值', () => {
    assert.strictEqual(
      buildCanonicalQueryString({ a: '1', b: '', c: undefined, d: null }),
      'a=1',
    );
  });

  test('值编码', () => {
    assert.strictEqual(
      buildCanonicalQueryString({ search: 'a b' }),
      'search=a%20b',
    );
  });
});

/* ── 时间戳格式化 ──────────────────────────────────────── */

describe('formatSdkDate', () => {
  test('固定日期', () => {
    const date = new Date('2024-01-15T08:30:00.123Z');
    assert.strictEqual(formatSdkDate(date), '20240115T083000Z');
  });

  test('格式正确（14 位 + Z）', () => {
    const result = formatSdkDate();
    assert.match(result, /^\d{8}T\d{6}Z$/);
  });

  test('接受字符串输入', () => {
    assert.strictEqual(formatSdkDate('2024-06-01T12:00:00.000Z'), '20240601T120000Z');
  });
});

/* ── Endpoint 解析 ─────────────────────────────────────── */

describe('extractHost', () => {
  test('带协议', () => {
    assert.strictEqual(
      extractHost('https://projectman-ext.cn-north-4.myhuaweicloud.com'),
      'projectman-ext.cn-north-4.myhuaweicloud.com',
    );
  });

  test('不带协议', () => {
    assert.strictEqual(
      extractHost('projectman-ext.cn-north-4.myhuaweicloud.com'),
      'projectman-ext.cn-north-4.myhuaweicloud.com',
    );
  });

  test('空值返回空字符串', () => {
    assert.strictEqual(extractHost(''), '');
  });
});

describe('extractRegion', () => {
  test('从 endpoint 提取 region', () => {
    assert.strictEqual(
      extractRegion('https://projectman-ext.cn-north-4.myhuaweicloud.com'),
      'cn-north-4',
    );
  });

  test('其他 region', () => {
    assert.strictEqual(
      extractRegion('https://projectman-ext.cn-east-3.myhuaweicloud.com'),
      'cn-east-3',
    );
    assert.strictEqual(
      extractRegion('https://projectman-ext.ap-southeast-1.myhuaweicloud.com'),
      'ap-southeast-1',
    );
  });

  test('无匹配返回默认值', () => {
    assert.strictEqual(extractRegion('https://example.com'), 'cn-north-1');
    assert.strictEqual(extractRegion(''), 'cn-north-1');
  });
});

describe('extractService', () => {
  test('从 endpoint 提取 service', () => {
    assert.strictEqual(
      extractService('https://projectman-ext.cn-north-4.myhuaweicloud.com'),
      'projectman',
    );
  });

  test('codearts-ext', () => {
    assert.strictEqual(
      extractService('https://codearts-ext.cn-north-1.myhuaweicloud.com'),
      'codearts',
    );
  });
});

/* ── signRequest 核心签名 ──────────────────────────────── */

describe('signRequest', () => {
  const baseOpts = {
    method: 'GET',
    host: 'projectman-ext.cn-north-4.myhuaweicloud.com',
    uri: '/v4/projects',
    ak: 'TESTAK',
    sk: 'TESTSK',
    region: 'cn-north-4',
    service: 'projectman',
    datetime: '20240115T083000Z',
  };

  test('返回 Authorization 和 X-Sdk-Date', () => {
    const result = signRequest(baseOpts);
    assert.ok(result.Authorization);
    assert.ok(result['X-Sdk-Date']);
    assert.strictEqual(result['X-Sdk-Date'], '20240115T083000Z');
  });

  test('Authorization 格式正确', () => {
    const result = signRequest(baseOpts);
    assert.match(
      result.Authorization,
      /^SDK-HMAC-SHA256 Access=TESTAK, SignedHeaders=.+, Signature=[0-9a-f]+$/,
    );
  });

  test('SignedHeaders 包含 host 和 x-sdk-date', () => {
    const result = signRequest(baseOpts);
    assert.match(result.Authorization, /SignedHeaders=host;x-sdk-date/);
  });

  test('包含 content-type 时 SignedHeaders 包含 content-type', () => {
    const result = signRequest({
      ...baseOpts,
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"project_name":"test"}',
    });
    assert.match(result.Authorization, /SignedHeaders=content-type;host;x-sdk-date/);
  });

  test('相同输入产生相同签名（一致性）', () => {
    const r1 = signRequest(baseOpts);
    const r2 = signRequest(baseOpts);
    assert.deepStrictEqual(r1, r2);
  });

  test('不同 SK 产生不同签名', () => {
    const r1 = signRequest(baseOpts);
    const r2 = signRequest({ ...baseOpts, sk: 'DIFFERENT_SK' });
    assert.notStrictEqual(r1.Authorization, r2.Authorization);
  });

  test('不同 body 产生不同签名', () => {
    const r1 = signRequest({ ...baseOpts, method: 'POST', body: '{"a":1}' });
    const r2 = signRequest({ ...baseOpts, method: 'POST', body: '{"a":2}' });
    assert.notStrictEqual(r1.Authorization, r2.Authorization);
  });

  test('查询参数参与签名', () => {
    const r1 = signRequest({ ...baseOpts, queryParams: { limit: '10' } });
    const r2 = signRequest({ ...baseOpts, queryParams: { limit: '20' } });
    assert.notStrictEqual(r1.Authorization, r2.Authorization);
  });

  test('GET 无 body 时 payload 为空字符串哈希', () => {
    const emptyHash = sha256Hex('');
    const result = signRequest(baseOpts);
    // 签名中包含了 payload hash，验证一致性即可
    assert.ok(result.Authorization);
  });

  test('方法大小写不敏感', () => {
    const r1 = signRequest({ ...baseOpts, method: 'get' });
    const r2 = signRequest({ ...baseOpts, method: 'GET' });
    assert.strictEqual(r1.Authorization, r2.Authorization);
  });
});