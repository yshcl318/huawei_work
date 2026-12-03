# 测试场景：列出仓库分支

---

## 场景信息

**场景编号**：001-list-branches
**创建日期**：2026-04-29
**目标仓库**：hello_simida/ops-transformer
**测试目的**：验证 gitcode_list_branches 工具能正确获取仓库的所有分支列表

---

## 操作步骤

1. 调用 gitcode_list_branches 获取仓库分支列表
   - 工具：`gitcode_list_branches`
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证点：返回包含多个分支的 JSON 数组

---

## 预期结果

- 返回状态码为成功（无 error 字段）
- 返回结果为数组类型，包含至少 1 个分支
- 每个分支对象包含必要字段：name, commit, default_branch, protected
- master 分支存在且标记为 default_branch=true
- 分支信息包含 commit.sha 和 commit.message

---

## 关注点

- 工具名称：gitcode_list_branches
- 参数格式：owner 和 repo 参数拼写是否正确
- 错误处理：仓库不存在时返回 404 错误信息是否清晰

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Bot 命令触发方式正确

```
执行测试场景：001-list-branches

目标：验证 gitcode_list_branches 工具能正确列出仓库 hello_simida/ops-transformer 的所有分支

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：
1. 使用 gitcode_list_branches 工具获取分支列表
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 注意：仓库名是 ops-transformer（不是 ops-transforme）

记录要求（重要！必须严格遵守）：
- 每一步操作后必须记录：
  - 工具名称
  - 调用参数（完整）
  - 返回结果（原始JSON或错误信息）
  - 执行状态（SUCCESS/FAILED）
- 如果遇到错误，必须记录：
  - 错误类型（API错误/参数问题/权限问题/网络问题/描述问题）
  - 错误详细信息
  - 解决尝试（如果有）
- 最后输出完整的问题汇总

输出格式：
## 执行日志

### 步骤1：{步骤名称}
- 工具：{工具名}
- 参数：{参数}
- 结果：SUCCESS/FAILED
- 响应：[原始响应]

### 步骤2：...

## 问题汇总
- 成功：X步
- 失败：Y步
- 问题类型：[分类]
- 发现的问题：[详细描述]

请开始执行测试，使用GitCode MCP工具完成所有操作。
```

---

## 执行记录

| 执行编号 | 日期 | 状态 | 日志文件 |
|----------|------|------|----------|
| run1 | 2026-04-29 | PASS | logs/2026-04-29/001-list-branches-run1.md |