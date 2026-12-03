/**
 * 华为云 AK/SK 签名模块（SDK-HMAC-SHA256 算法）
 *
 * 签名流程：
 *   1. 构造 CanonicalRequest
 *   2. 构造 StringToSign = Algorithm + "\n" + RequestDateTime + "\n" + Hash(CanonicalRequest)
 *   3. Signature = HexEncode(HMAC-SHA256(SK, StringToSign))
 *   4. Authorization: SDK-HMAC-SHA256 Credential=AK/credentialScope, SignedHeaders=xxx, Signature=xxx
 *      credentialScope = YYYYMMDD/region/service/sdk-request
 */

import crypto from 'node:crypto';

/* ── 基础哈希函数 ──────────────────────────────────────── */

/** SHA256 十六进制摘要 */
export function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

/** HMAC-SHA256 十六进制摘要 */
export function hmacSha256Hex(key, data) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest('hex');
}

/* ── URI 编码 ──────────────────────────────────────────── */

/**
 * RFC 3986 URI 编码
 * 未保留字符 A-Z a-z 0-9 - _ . ~ 不编码，其余全部编码为 %XX
 */
export function uriEncode(str) {
  return encodeURIComponent(String(str))
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A');
}

/** URI 路径编码：每段单独编码，斜杠 / 保留 */
export function encodeUriPath(path) {
  if (!path) return '/';
  return path.split('/').map((seg) => uriEncode(seg)).join('/');
}

/* ── CanonicalQueryString ─────────────────────────────── */

/**
 * 构造规范查询字符串
 * 规则：按参数名字典序排列，key 和 value 均 RFC 3986 编码，空值过滤
 */
export function buildCanonicalQueryString(params) {
  if (!params || Object.keys(params).length === 0) return '';
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => [uriEncode(k), uriEncode(String(v))])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
}

/* ── 时间戳格式化 ──────────────────────────────────────── */

/**
 * 格式化 SDK 时间戳：YYYYMMDDTHHMMSSZ（UTC）
 * @param {Date|string} [date] - 可传入固定值用于测试
 */
export function formatSdkDate(date = new Date()) {
  const iso = date instanceof Date ? date.toISOString() : new Date(date).toISOString();
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/* ── Endpoint 解析 ─────────────────────────────────────── */

/** 从 endpoint 提取主机名 */
export function extractHost(endpoint) {
  if (!endpoint) return '';
  try {
    return new URL(endpoint).hostname;
  } catch {
    return endpoint.replace(/^https?:\/\//, '').split('/')[0];
  }
}

/** 从 endpoint 提取区域，如 cn-north-4 */
export function extractRegion(endpoint) {
  if (!endpoint) return 'cn-north-1';
  // 匹配 xx-xxx-N 格式的 region
  const m = endpoint.match(/\.([a-z]{2}-[a-z]+-[0-9]+)\./);
  return m ? m[1] : 'cn-north-1';
}

/** 从 endpoint 提取服务名，如 projectman */
export function extractService(endpoint) {
  const host = extractHost(endpoint);
  const first = host.split('.')[0] || 'codearts';
  return first.replace(/-ext$/, '').replace(/-myhuaweicloud$/, '');
}

/* ── 核心签名函数 ──────────────────────────────────────── */

/**
 * 对请求进行 AK/SK 签名
 *
 * @param {Object}  opts
 * @param {string}  opts.method       - HTTP 方法 (GET/POST/...)
 * @param {string}  opts.host         - 主机名（不含协议和端口）
 * @param {string}  opts.uri          - URI 路径，如 /v4/project
 * @param {Object}  [opts.queryParams]- 查询参数键值对
 * @param {Object}  [opts.headers]    - 额外需签名的请求头（如 content-type）
 * @param {string}  [opts.body='']    - 请求体字符串
 * @param {string}  opts.ak           - 访问密钥 ID
 * @param {string}  opts.sk           - 访问密钥
 * @param {string}  opts.region       - 区域，如 cn-north-4
 * @param {string}  opts.service      - 服务名，如 projectman
 * @param {string}  [opts.datetime]   - 固定时间戳（用于测试）
 * @returns {{ Authorization: string, 'X-Sdk-Date': string }}
 */
export function signRequest({
  method,
  host,
  uri,
  queryParams,
  headers = {},
  body = '',
  ak,
  sk,
  region,
  service,
  datetime,
}) {
  /* 1 ── 时间戳 */
  const sdkDate = datetime || formatSdkDate();

  /* 2 ── 构建参与签名的请求头（自动包含 host 和 x-sdk-date） */
  const signingHeaders = {
    host,
    'x-sdk-date': sdkDate,
    ...headers,
  };

  // 头名转小写、值去首尾空白，按头名字典序排列
  const sorted = Object.entries(signingHeaders)
    .map(([k, v]) => [k.toLowerCase().trim(), String(v).trim()])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const canonicalHeaders = sorted.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders    = sorted.map(([k]) => k).join(';');

  /* 3 ── CanonicalURI（华为云 APIG 会规范化路径，补尾部斜杠） */
  const normalizedUri = uri.endsWith('/') ? uri : uri + '/';
  const canonicalUri = encodeUriPath(normalizedUri);

  /* 4 ── CanonicalQueryString */
  const canonicalQueryString = buildCanonicalQueryString(queryParams);

  /* 5 ── Payload 哈希 */
  const hashedPayload = sha256Hex(body);

  /* 6 ── CanonicalRequest */
  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    hashedPayload,
  ].join('\n');

  /* 7 ── StringToSign */
  const hashedCanonicalRequest = sha256Hex(canonicalRequest);
  const stringToSign = [
    'SDK-HMAC-SHA256',
    sdkDate,
    hashedCanonicalRequest,
  ].join('\n');

  /* 8 ── 签名 */
  const signature = hmacSha256Hex(sk, stringToSign);

  /* 9 ── Authorization 头（华为云 SDK-HMAC-SHA256 格式：Access=AK，无 credential scope） */
  const authorization =
    `SDK-HMAC-SHA256 Access=${ak}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return { Authorization: authorization, 'X-Sdk-Date': sdkDate };
}