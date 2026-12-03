/**
 * tools.mjs 参数校验测试
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  validateCreateProject,
  validateListProjects,
  toolDefinitions,
  PROJECT_TYPES_ALL,
  PROJECT_TYPES_LIST,
  TEMPLATE_IDS,
  QUERY_TYPES,
} from '../tools.mjs';

/* ── 工具定义 ──────────────────────────────────────────── */

describe('toolDefinitions', () => {
  test('包含两个工具', () => {
    assert.strictEqual(toolDefinitions.length, 2);
    assert.strictEqual(toolDefinitions[0].name, 'create_project');
    assert.strictEqual(toolDefinitions[1].name, 'list_projects');
  });

  test('create_project 有正确的 inputSchema', () => {
    const schema = toolDefinitions[0].inputSchema;
    assert.deepStrictEqual(schema.required, ['project_name', 'project_type']);
    assert.deepStrictEqual(schema.properties.project_type.enum, PROJECT_TYPES_ALL);
    assert.deepStrictEqual(schema.properties.template_id.enum, TEMPLATE_IDS);
  });

  test('list_projects 有正确的 inputSchema', () => {
    const schema = toolDefinitions[1].inputSchema;
    assert.deepStrictEqual(schema.properties.project_type.enum, PROJECT_TYPES_LIST);
    assert.deepStrictEqual(schema.properties.query_type.enum, QUERY_TYPES);
  });
});

/* ── validateCreateProject ────────────────────────────── */

describe('validateCreateProject', () => {
  test('合法参数返回 ok', () => {
    const result = validateCreateProject({ project_name: '测试项目', project_type: 'scrum' });
    assert.ok(result.ok);
    assert.strictEqual(result.body.project_name, '测试项目');
    assert.strictEqual(result.body.project_type, 'scrum');
  });

  test('包含所有可选字段', () => {
    const result = validateCreateProject({
      project_name: '项目',
      project_type: 'scrum',
      description: '描述',
      enterprise_id: 'ent-123',
      source: 'src',
      template_id: '10001',
    });
    assert.ok(result.ok);
    assert.strictEqual(result.body.description, '描述');
    assert.strictEqual(result.body.enterprise_id, 'ent-123');
    assert.strictEqual(result.body.source, 'src');
    assert.strictEqual(result.body.template_id, '10001');
  });

  test('project_name 缺失', () => {
    const result = validateCreateProject({ project_type: 'scrum' });
    assert.ok(!result.ok);
    assert.ok(result.error.isError);
  });

  test('project_name 空字符串', () => {
    const result = validateCreateProject({ project_name: '', project_type: 'scrum' });
    assert.ok(!result.ok);
  });

  test('project_name 超过 128 字符', () => {
    const result = validateCreateProject({ project_name: 'a'.repeat(129), project_type: 'scrum' });
    assert.ok(!result.ok);
  });

  test('project_name 恰好 128 字符', () => {
    const result = validateCreateProject({ project_name: 'a'.repeat(128), project_type: 'scrum' });
    assert.ok(result.ok);
  });

  test('project_type 缺失', () => {
    const result = validateCreateProject({ project_name: '项目' });
    assert.ok(!result.ok);
  });

  test('project_type 非法值', () => {
    const result = validateCreateProject({ project_name: '项目', project_type: 'invalid' });
    assert.ok(!result.ok);
  });

  test('project_type 所有合法值', () => {
    for (const pt of PROJECT_TYPES_ALL) {
      if (pt === 'ipd') continue; // ipd 需要 template_id
      const result = validateCreateProject({ project_name: '项目', project_type: pt });
      assert.ok(result.ok, `project_type=${pt} 应该合法`);
    }
  });

  test('project_type=ipd 时 template_id 必传', () => {
    const result = validateCreateProject({ project_name: '项目', project_type: 'ipd' });
    assert.ok(!result.ok);
  });

  test('project_type=ipd 且 template_id 合法', () => {
    const result = validateCreateProject({ project_name: '项目', project_type: 'ipd', template_id: '10001' });
    assert.ok(result.ok);
    assert.strictEqual(result.body.template_id, '10001');
  });

  test('project_type=ipd 且 template_id 非法', () => {
    const result = validateCreateProject({ project_name: '项目', project_type: 'ipd', template_id: '99999' });
    assert.ok(!result.ok);
  });

  test('source 超过 64 字符', () => {
    const result = validateCreateProject({
      project_name: '项目',
      project_type: 'scrum',
      source: 'a'.repeat(65),
    });
    assert.ok(!result.ok);
  });

  test('source 恰好 64 字符', () => {
    const result = validateCreateProject({
      project_name: '项目',
      project_type: 'scrum',
      source: 'a'.repeat(64),
    });
    assert.ok(result.ok);
  });

  test('template_id 非法值', () => {
    const result = validateCreateProject({
      project_name: '项目',
      project_type: 'scrum',
      template_id: '99999',
    });
    assert.ok(!result.ok);
  });

  test('description 非字符串', () => {
    const result = validateCreateProject({
      project_name: '项目',
      project_type: 'scrum',
      description: 123,
    });
    assert.ok(!result.ok);
  });

  test('空参数', () => {
    const result = validateCreateProject({});
    assert.ok(!result.ok);
  });

  test('null 参数', () => {
    const result = validateCreateProject(null);
    assert.ok(!result.ok);
  });
});

/* ── validateListProjects ─────────────────────────────── */

describe('validateListProjects', () => {
  test('无参数使用默认值', () => {
    const result = validateListProjects({});
    assert.ok(result.ok);
    assert.strictEqual(result.queryParams.offset, 0);
    assert.strictEqual(result.queryParams.limit, 10);
  });

  test('null 参数使用默认值', () => {
    const result = validateListProjects(null);
    assert.ok(result.ok);
  });

  test('自定义 offset 和 limit', () => {
    const result = validateListProjects({ offset: 20, limit: 10 });
    assert.ok(result.ok);
    assert.strictEqual(result.queryParams.offset, 20);
    assert.strictEqual(result.queryParams.limit, 10);
  });

  test('offset 超过 10000', () => {
    const result = validateListProjects({ offset: 10001, limit: 10 });
    assert.ok(!result.ok);
  });

  test('offset 恰好 10000', () => {
    const result = validateListProjects({ offset: 10000, limit: 10 });
    assert.ok(result.ok);
  });

  test('limit 超过 1000', () => {
    const result = validateListProjects({ limit: 1001 });
    assert.ok(!result.ok);
  });

  test('limit 恰好 1000', () => {
    const result = validateListProjects({ limit: 1000 });
    assert.ok(result.ok);
  });

  test('limit 小于 1', () => {
    const result = validateListProjects({ limit: 0 });
    assert.ok(!result.ok);
  });

  test('offset 不是 limit 整数倍', () => {
    const result = validateListProjects({ offset: 5, limit: 10 });
    assert.ok(!result.ok);
  });

  test('offset 是 limit 整数倍', () => {
    const result = validateListProjects({ offset: 30, limit: 10 });
    assert.ok(result.ok);
  });

  test('offset=0 是任何 limit 的整数倍', () => {
    const result = validateListProjects({ offset: 0, limit: 7 });
    assert.ok(result.ok);
  });

  test('project_type 合法值', () => {
    for (const pt of PROJECT_TYPES_LIST) {
      const result = validateListProjects({ project_type: pt });
      assert.ok(result.ok, `project_type=${pt} 应该合法`);
    }
  });

  test('project_type 非法值', () => {
    const result = validateListProjects({ project_type: 'ipd' });
    assert.ok(!result.ok);
  });

  test('sort 合法格式', () => {
    const result = validateListProjects({ sort: 'create_time:desc' });
    assert.ok(result.ok);
    assert.strictEqual(result.queryParams.sort, 'create_time:desc');
  });

  test('sort 多组', () => {
    const result = validateListProjects({ sort: 'create_time:desc,update_time:asc' });
    assert.ok(result.ok);
  });

  test('sort 4 组（上限）', () => {
    const result = validateListProjects({ sort: 'a:asc,b:desc,c:asc,d:desc' });
    assert.ok(result.ok);
  });

  test('sort 超过 4 组', () => {
    const result = validateListProjects({ sort: 'a:asc,b:desc,c:asc,d:desc,e:asc' });
    assert.ok(!result.ok);
  });

  test('sort 格式错误 - 缺少方向', () => {
    const result = validateListProjects({ sort: 'create_time' });
    assert.ok(!result.ok);
  });

  test('sort 格式错误 - 非法方向', () => {
    const result = validateListProjects({ sort: 'create_time:invalid' });
    assert.ok(!result.ok);
  });

  test('archive 布尔值', () => {
    const r1 = validateListProjects({ archive: true });
    const r2 = validateListProjects({ archive: false });
    assert.ok(r1.ok);
    assert.ok(r2.ok);
    assert.strictEqual(r1.queryParams.archive, true);
    assert.strictEqual(r2.queryParams.archive, false);
  });

  test('archive 非布尔值', () => {
    const result = validateListProjects({ archive: 'yes' });
    assert.ok(!result.ok);
  });

  test('query_type 合法值', () => {
    for (const qt of QUERY_TYPES) {
      const result = validateListProjects({ query_type: qt });
      assert.ok(result.ok, `query_type=${qt} 应该合法`);
    }
  });

  test('query_type 非法值', () => {
    const result = validateListProjects({ query_type: 'invalid' });
    assert.ok(!result.ok);
  });

  test('search 字符串', () => {
    const result = validateListProjects({ search: '关键词' });
    assert.ok(result.ok);
    assert.strictEqual(result.queryParams.search, '关键词');
  });

  test('所有参数组合', () => {
    const result = validateListProjects({
      offset: 0,
      limit: 20,
      search: '测试',
      project_type: 'scrum',
      sort: 'create_time:desc',
      archive: false,
      query_type: 'domain_projects',
    });
    assert.ok(result.ok);
    assert.strictEqual(result.queryParams.offset, 0);
    assert.strictEqual(result.queryParams.limit, 20);
    assert.strictEqual(result.queryParams.search, '测试');
    assert.strictEqual(result.queryParams.project_type, 'scrum');
    assert.strictEqual(result.queryParams.sort, 'create_time:desc');
    assert.strictEqual(result.queryParams.archive, false);
    assert.strictEqual(result.queryParams.query_type, 'domain_projects');
  });
});