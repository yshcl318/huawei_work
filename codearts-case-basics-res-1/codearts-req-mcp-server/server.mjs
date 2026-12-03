#!/usr/bin/env node
/**
 * CodeArts Req MCP Server — 主入口
 *
 * 基于 @modelcontextprotocol/sdk 的 stdio 类型 MCP Server，
 * 封装华为云 CodeArts 需求管理 API，提供两个工具：
 *   - create_project：创建项目（POST /v4/project）
 *   - list_projects：查询项目列表（GET /v4/projects）
 *
 * 环境变量：
 *   CODEARTS_REQ_ENDPOINT - 终端节点
 *   CODEARTS_REQ_AK       - 访问密钥 AK
 *   CODEARTS_REQ_SK       - 访问密钥 SK
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { toolDefinitions, validateCreateProject, validateListProjects } from './tools.mjs';
import { loadConfig, callApi } from './client.mjs';
import {
  makeSuccessResponse,
  missingConfig,
  invalidArguments,
  networkError,
} from './errors.mjs';

const SERVER_NAME    = 'codearts-req';
const SERVER_VERSION = '1.0.0';

/* ── 工具处理函数 ──────────────────────────────────────── */

/**
 * create_project：创建项目
 * 返回字段：project_id, project_num_id, project_name, project_type, user_num_id
 */
async function handleCreateProject(args) {
  // 1. 参数校验
  const validation = validateCreateProject(args);
  if (!validation.ok) return validation.error;

  // 2. 配置检查
  const config = loadConfig();
  if (!config.ok) {
    return missingConfig(
      `缺少必要的环境变量配置：${config.missing.join(', ')}`,
      { missing: config.missing },
    );
  }

  // 3. 调用 API
  const result = await callApi({
    method: 'POST',
    path: '/v4/project',
    body: validation.body,
    config,
  });
  if (!result.ok) return result; // API 错误或网络错误

  // 4. 提取返回字段
  const d = result.data || {};
  const picked = {};
  for (const k of ['project_id', 'project_num_id', 'project_name', 'project_type', 'user_num_id']) {
    if (d[k] !== undefined) picked[k] = d[k];
  }
  const out = Object.keys(picked).length > 0 ? picked : d;

  return makeSuccessResponse(out);
}

/**
 * list_projects：查询项目列表
 * 返回字段：projects（数组）, total（整数）
 */
async function handleListProjects(args) {
  // 1. 参数校验
  const validation = validateListProjects(args);
  if (!validation.ok) return validation.error;

  // 2. 配置检查
  const config = loadConfig();
  if (!config.ok) {
    return missingConfig(
      `缺少必要的环境变量配置：${config.missing.join(', ')}`,
      { missing: config.missing },
    );
  }

  // 3. 调用 API
  const result = await callApi({
    method: 'GET',
    path: '/v4/projects',
    query: validation.queryParams,
    config,
  });
  if (!result.ok) return result;

  // 4. 提取返回字段
  const d = result.data || {};
  const out = {
    projects: Array.isArray(d.projects) ? d.projects : [],
    total: typeof d.total === 'number' ? d.total : (Array.isArray(d.projects) ? d.projects.length : 0),
  };

  return makeSuccessResponse(out);
}

/* ── MCP Server 定义 ──────────────────────────────────── */

const server = new Server(
  { name: SERVER_NAME, version: SERVER_VERSION },
  { capabilities: { tools: {} } },
);

// 注册工具列表
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: toolDefinitions,
}));

// 注册工具调用
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'create_project':
        return await handleCreateProject(args || {});
      case 'list_projects':
        return await handleListProjects(args || {});
      default:
        return invalidArguments(`未知的工具：${name}`);
    }
  } catch (error) {
    // 兜底：未预期的异常也不崩溃
    if (error.name === 'TypeError' || error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
      return networkError(`网络请求失败：${error.message}`, { error_name: error.name, system_code: error.code });
    }
    return networkError(`发生意外错误：${error.message}`, { error_name: error.name, stack: error.stack });
  }
});

/* ── 启动 ──────────────────────────────────────────────── */

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[${SERVER_NAME}] MCP Server 已启动 (v${SERVER_VERSION})`);
}

// 仅在直接执行时启动（被 import 时不自动启动）
import { fileURLToPath } from 'node:url';
const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && fileURLToPath(new URL('file:///' + process.argv[1].replace(/\\/g, '/'))) === __filename) {
  main().catch((e) => {
    console.error(`[${SERVER_NAME}] 启动失败：`, e);
    process.exit(1);
  });
}

/* ── 导出（供测试使用） ────────────────────────────────── */

export {
  server,
  handleCreateProject,
  handleListProjects,
  SERVER_NAME,
  SERVER_VERSION,
};