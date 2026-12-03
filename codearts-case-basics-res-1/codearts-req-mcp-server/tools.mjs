/**
 * 工具定义与参数校验模块
 */

import { invalidArguments } from './errors.mjs';

/* ── 枚举常量 ──────────────────────────────────────────── */

export const PROJECT_TYPES_ALL  = ['scrum', 'normal', 'xboard', 'basic', 'phoenix', 'ipd'];
export const PROJECT_TYPES_LIST = ['scrum', 'normal', 'xboard'];
export const TEMPLATE_IDS       = ['10001', '10002', '10003'];
export const QUERY_TYPES        = ['domain_projects', 'absent'];

/* ── 工具 Schema 定义 ──────────────────────────────────── */

export const toolDefinitions = [
  {
    name: 'create_project',
    description: '创建 CodeArts 需求管理项目（POST /v4/project）',
    inputSchema: {
      type: 'object',
      properties: {
        project_name:  { type: 'string', minLength: 1, maxLength: 128, description: '项目名称（必填，1-128 字符）' },
        project_type:  { type: 'string', enum: PROJECT_TYPES_ALL, description: '项目类型（必填）' },
        description:   { type: 'string', description: '项目描述（选填）' },
        enterprise_id: { type: 'string', description: '企业项目 ID（选填）' },
        source:        { type: 'string', maxLength: 64, description: '来源标识（选填，0-64 字符）' },
        template_id:   { type: 'string', enum: TEMPLATE_IDS, description: '模板 ID（选填，project_type=ipd 时必传）' },
      },
      required: ['project_name', 'project_type'],
    },
  },
  {
    name: 'list_projects',
    description: '查询 CodeArts 需求管理项目列表（GET /v4/projects）',
    inputSchema: {
      type: 'object',
      properties: {
        offset:       { type: 'integer', minimum: 0, maximum: 10000, default: 0,  description: '偏移量（选填，默认 0，须为 limit 整数倍）' },
        limit:        { type: 'integer', minimum: 1, maximum: 1000,  default: 10, description: '每页数量（选填，默认 10）' },
        search:       { type: 'string', description: '搜索关键字（选填）' },
        project_type: { type: 'string', enum: PROJECT_TYPES_LIST, description: '项目类型筛选（选填）' },
        sort:         { type: 'string', description: '排序规则，格式 字段:方向，多组逗号分隔，最多 4 组，方向 asc/desc（选填）' },
        archive:      { type: 'boolean', description: '是否查询归档项目（选填）' },
        query_type:   { type: 'string', enum: QUERY_TYPES, description: '查询类型（选填）' },
      },
    },
  },
];

/* ── 参数校验：create_project ─────────────────────────── */

/**
 * @param {Object} args
 * @returns {{ ok: true, body: Object } | { ok: false, error: Object }}
 */
export function validateCreateProject(args) {
  const errors = [];
  const { project_name, project_type, description, enterprise_id, source, template_id } = args || {};

  // project_name：必填，1-128 字符
  if (typeof project_name !== 'string' || project_name.length < 1 || project_name.length > 128) {
    errors.push(`project_name 必填，且为 1-128 字符的字符串（当前长度 ${typeof project_name === 'string' ? project_name.length : 'N/A'}）`);
  }

  // project_type：必填，枚举
  if (!PROJECT_TYPES_ALL.includes(project_type)) {
    errors.push(`project_type 必填，且为以下之一：${PROJECT_TYPES_ALL.join(' / ')}`);
  }

  // description：选填，字符串
  if (description !== undefined && description !== null && typeof description !== 'string') {
    errors.push('description 选填，但必须为字符串');
  }

  // enterprise_id：选填，字符串
  if (enterprise_id !== undefined && enterprise_id !== null && typeof enterprise_id !== 'string') {
    errors.push('enterprise_id 选填，但必须为字符串');
  }

  // source：选填，0-64 字符
  if (source !== undefined && source !== null) {
    if (typeof source !== 'string' || source.length > 64) {
      errors.push(`source 选填，且为 0-64 字符的字符串（当前长度 ${typeof source === 'string' ? source.length : 'N/A'}）`);
    }
  }

  // template_id：选填，枚举；project_type=ipd 时必传
  if (template_id !== undefined && template_id !== null && template_id !== '') {
    if (!TEMPLATE_IDS.includes(String(template_id))) {
      errors.push(`template_id 选填，且为以下之一：${TEMPLATE_IDS.join(' / ')}`);
    }
  }
  if (project_type === 'ipd' && (template_id === undefined || template_id === null || template_id === '')) {
    errors.push('当 project_type = ipd 时，template_id 必传');
  }

  if (errors.length > 0) {
    return { ok: false, error: invalidArguments(`参数校验失败：\n${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}`) };
  }

  // 构建请求体（仅包含有值的字段）
  const body = { project_name, project_type };
  if (description    !== undefined && description    !== null) body.description    = description;
  if (enterprise_id  !== undefined && enterprise_id  !== null) body.enterprise_id  = enterprise_id;
  if (source         !== undefined && source         !== null) body.source         = source;
  if (template_id    !== undefined && template_id    !== null && template_id !== '') body.template_id = String(template_id);

  return { ok: true, body };
}

/* ── 参数校验：list_projects ──────────────────────────── */

/**
 * @param {Object} args
 * @returns {{ ok: true, queryParams: Object } | { ok: false, error: Object }}
 */
export function validateListProjects(args) {
  const errors = [];
  const { offset, limit, search, project_type, sort, archive, query_type } = args || {};

  // offset：选填，整数，0-10000，默认 0
  const off = offset === undefined ? 0 : Number(offset);
  const lim = limit  === undefined ? 10 : Number(limit);

  if (!Number.isInteger(off) || off < 0 || off > 10000) {
    errors.push('offset 选填，整数，范围 0-10000，默认 0');
  }
  if (!Number.isInteger(lim) || lim < 1 || lim > 1000) {
    errors.push('limit 选填，整数，范围 1-1000，默认 10');
  }
  // offset 须为 limit 整数倍（仅在两者均合法时校验）
  if (Number.isInteger(off) && Number.isInteger(lim) && lim >= 1 && off % lim !== 0) {
    errors.push(`offset 必须为 limit 的整数倍（offset=${off}, limit=${lim}）`);
  }

  // search：选填，字符串
  if (search !== undefined && search !== null && typeof search !== 'string') {
    errors.push('search 选填，但必须为字符串');
  }

  // project_type：选填，枚举
  if (project_type !== undefined && project_type !== null && !PROJECT_TYPES_LIST.includes(project_type)) {
    errors.push(`project_type 选填，且为以下之一：${PROJECT_TYPES_LIST.join(' / ')}`);
  }

  // sort：选填，格式 字段:方向，最多 4 组
  if (sort !== undefined && sort !== null && sort !== '') {
    if (typeof sort !== 'string') {
      errors.push('sort 选填，但必须为字符串，格式 字段:方向，多组逗号分隔，最多 4 组');
    } else {
      const groups = sort.split(',').map((g) => g.trim()).filter(Boolean);
      if (groups.length > 4) {
        errors.push('sort 最多 4 组排序规则');
      } else {
        for (const g of groups) {
          if (!/^[^:]+:(asc|desc)$/i.test(g)) {
            errors.push(`sort 格式非法：「${g}」，应为 字段:asc 或 字段:desc`);
            break;
          }
        }
      }
    }
  }

  // archive：选填，布尔
  if (archive !== undefined && archive !== null && typeof archive !== 'boolean') {
    errors.push('archive 选填，但必须为布尔值');
  }

  // query_type：选填，枚举
  if (query_type !== undefined && query_type !== null && !QUERY_TYPES.includes(query_type)) {
    errors.push(`query_type 选填，且为以下之一：${QUERY_TYPES.join(' / ')}`);
  }

  if (errors.length > 0) {
    return { ok: false, error: invalidArguments(`参数校验失败：\n${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}`) };
  }

  // 构建查询参数（仅包含有值的字段）
  const queryParams = {};
  queryParams.offset = off;
  queryParams.limit  = lim;
  if (search       !== undefined && search       !== null) queryParams.search       = search;
  if (project_type !== undefined && project_type !== null) queryParams.project_type = project_type;
  if (sort         !== undefined && sort         !== null && sort !== '') queryParams.sort = sort;
  if (archive      !== undefined && archive      !== null) queryParams.archive      = archive;
  if (query_type   !== undefined && query_type   !== null) queryParams.query_type   = query_type;

  return { ok: true, queryParams };
}