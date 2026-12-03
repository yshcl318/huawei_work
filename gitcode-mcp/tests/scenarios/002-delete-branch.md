# 测试场景：删除仓库分支

---

## 场景信息

**场景编号**：002-delete-branch
**创建日期**：2026-04-29
**目标仓库**：hello_simida/ops-transformer
**目标分支**：wt-origin-master
**测试目的**：验证 gitcode_delete_branch 工具能正确删除仓库中的指定分支

---

## 操作步骤

1. 调用 gitcode_list_branches 确认目标分支存在
   - 工具：`gitcode_list_branches`
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证点：返回结果中包含 wt-origin-master 分支

2. 调用 gitcode_delete_branch 删除目标分支
   - 工具：`gitcode_delete_branch`
   - 参数：owner="hello_simida", repo="ops-transformer", name="wt-origin-master"
   - 验证点：返回成功状态（无 error 字段）

3. 调用 gitcode_list_branches 验证分支已被删除
   - 工具：`gitcode_list_branches`
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证点：返回结果中不再包含 wt-origin-master 分支

---

## 预期结果

- 步骤1：wt-origin-master 分支存在于分支列表中
- 步骤2：删除操作返回成功状态
- 步骤3：wt-origin-master 分支不再出现在分支列表中

---

## 关注点

- 工具名称：gitcode_delete_branch
- 参数格式：分支名称是否需要 URL 编码（含特殊字符如 `/`）
- 错误处理：分支不存在时返回 404 错误信息是否清晰
- 错误处理：分支被保护时返回 403 错误信息是否清晰

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Bot 命令触发方式正确

```
执行测试场景：002-delete-branch

目标：验证 gitcode_delete_branch 工具能正确删除仓库 hello_simida/ops-transformer 中的 wt-origin-master 分支

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：
1. 使用 gitcode_list_branches 工具获取分支列表，确认 wt-origin-master 分支存在
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证：检查返回结果中是否包含 name="wt-origin-master" 的分支

2. 使用 gitcode_delete_branch 工具删除 wt-origin-master 分支
   - 参数：owner="hello_simida", repo="ops-transformer", name="wt-origin-master"
   - 注意：分支名称会被自动 URL 编码处理特殊字符

3. 使用 gitcode_list_branches 工具再次获取分支列表，验证删除成功
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证：检查返回结果中是否不再包含 wt-origin-master 分支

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
| run1 | 2026-04-29 | PASS | logs/2026-04-29/002-delete-branch-run1.md |