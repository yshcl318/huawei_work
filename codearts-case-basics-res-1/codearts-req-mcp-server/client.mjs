/**
 * 华为云 HTTP 客户端模块（带 AK/SK 自动签名）
 */

import { signRequest, extractHost, extractRegion, extractService } from './sign.mjs';
import { networkError, apiError } from './errors.mjs';

/* ── 配置加载 ──────────────────────────────────────────── */

/**
 * 从环境变量读取并验证配置
 * @returns {{ ok: true, endpoint, ak, sk, host, region, service } | { ok: false, missing: string[] }}
 */
export function loadConfig() {
  const endpoint = process.env.CODEARTS_REQ_ENDPOINT;
  const ak       = process.env.CODEARTS_REQ_AK;
  const sk       = process.env.CODEARTS_REQ_SK;

  const missing = [];
  if (!endpoint) missing.push('CODEARTS_REQ_ENDPOINT');
  if (!ak)       missing.push('CODEARTS_REQ_AK');
  if (!sk)       missing.push('CODEARTS_REQ_SK');

  if (missing.length > 0) return { ok: false, missing };

  const cleanEndpoint = endpoint.replace(/\/+$/, ''); // 去尾部斜杠
  return {
    ok: true,
    endpoint: cleanEndpoint,
    ak,
    sk,
    host:   extractHost(cleanEndpoint),
    region: extractRegion(cleanEndpoint),
    service: extractService(cleanEndpoint),
  };
}

/* ── API 调用 ──────────────────────────────────────────── */

/**
 * 发送带签名的 HTTP 请求到华为云 API
 *
 * @param {Object}  opts
 * @param {string}  opts.method     - GET / POST / ...
 * @param {string}  opts.path       - API 路径，如 /v4/project
 * @param {Object}  [opts.query]    - 查询参数
 * @param {Object}  [opts.body]     - 请求体对象（POST 时使用）
 * @param {Object}  opts.config     - loadConfig() 返回的配置
 * @returns {Promise<Object>} 成功返回 { ok: true, status, data }；失败返回 MCP 错误响应
 */
export async function callApi({ method, path, query, body, config }) {
  const { endpoint, ak, sk, host, region, service } = config;

  /* 1 ── 构建请求体与额外头 */
  const extraHeaders = {};
  let bodyStr = '';
  if (body !== undefined && body !== null && Object.keys(body).length > 0) {
    bodyStr = JSON.stringify(body);
    extraHeaders['content-type'] = 'application/json';
  }

  /* 2 ── AK/SK 签名 */
  const signHeaders = signRequest({
    method,
    host,
    uri: path,
    queryParams: query,
    headers: extraHeaders,
    body: bodyStr,
    ak,
    sk,
    region,
    service,
  });

  /* 3 ── 构建完整 URL */
  let url = `${endpoint}${path}`;
  if (query && Object.keys(query).length > 0) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
    }
    const qsStr = qs.toString();
    if (qsStr) url += `?${qsStr}`;
  }

  /* 4 ── 发送请求 */
  let resp;
  try {
    const fetchOpts = {
      method,
      headers: { ...extraHeaders, ...signHeaders },
    };
    if (bodyStr) fetchOpts.body = bodyStr;
    resp = await fetch(url, fetchOpts);
  } catch (e) {
    return networkError(`网络请求失败：${e.message}`, { url, error_name: e.name, system_code: e.code });
  }

  /* 5 ── 解析响应体 */
  let data;
  try {
    const text = await resp.text();
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    return networkError(`响应体解析失败：${e.message}`, { http_status: resp.status, url });
  }

  /* 6 ── 处理结果 */
  if (resp.status >= 200 && resp.status < 300) {
    return { ok: true, status: resp.status, data };
  }

  // 华为云 API 报错 → 透传 error_code / error_msg / http_status
  return apiError(
    data?.error_code,
    data?.error_msg,
    resp.status,
    { api_response: data },
  );
}