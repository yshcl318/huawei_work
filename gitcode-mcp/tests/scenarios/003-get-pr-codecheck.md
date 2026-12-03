# 测试场景：获取PR CodeCheck检视结果

---

## 场景信息

**场景编号**：003-get-pr-codecheck
**创建日期**：2026-04-29
**目标仓库**：cann/ops-transformer
**目标PR**：#4769
**测试目的**：验证能正确获取 PR 的 CodeCheck 检视结果数据

---

## 操作步骤

1. 获取 PR 详情信息
   - 工具：`gitcode_get_pull`
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 验证点：返回 PR 基本信息（状态、标题、源分支等）

2. 获取 PR 评论列表
   - 工具：`gitcode_list_pull_comments`
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 验证点：返回评论列表，包含 CodeCheck 机器人评论

3. 解析 CodeCheck 评论 URL
   - 操作：从评论中找到包含 `openlibing.com/apps/entryCheckDashCode` 的评论
   - 验证点：能提取 taskId、uuid、projectId 参数

4. 调用 CodeCheck API 获取检视数据
   - 操作：使用 curl 调用 openlibing.com API
   - 验证点：返回 CodeCheck 问题列表数据

---

## 预期结果

- 步骤1：返回 PR #4769 的基本信息
- 步骤2：返回评论列表，包含 branch_keeper 或类似机器人的 CodeCheck 评论
- 步骤3：成功从 URL 提取 taskId、uuid、projectId 参数
- 步骤4：返回 CodeCheck 检视问题数据（包含缺陷等级、文件路径、问题描述等）

---

## 关注点

- 工具名称：gitcode_get_pull, gitcode_list_pull_comments
- 参数格式：number 参数为整数类型
- 评论类型：区分 pull_comments（行级评论）和 issue_comments（整体评论）
- URL 解析：正则提取 taskId、uuid、projectId
- API 调用：CodeCheck API 需要正确的 headers 和参数

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Bot 命令触发方式正确

```
执行测试场景：003-get-pr-codecheck

目标：验证能正确获取 PR cann/ops-transformer#4769 的 CodeCheck 检视结果数据

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：
1. 使用 gitcode_get_pull 工具获取 PR #4769 的基本信息
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 记录：PR 状态、标题、源分支、目标分支

2. 使用 gitcode_list_pull_comments 工具获取 PR 评论列表
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 注意：此工具在 extended 或 all 工具集中可用
   - 筛选：找到包含 "openlibing.com/apps/entryCheckDashCode" 的机器人评论

3. 解析 CodeCheck 评论 URL 提取参数
   - URL 格式：https://www.openlibing.com/apps/entryCheckDashCode/MR_{taskId}/{uuid}?projectId={projectId}&codeHostingPlatformFlag=gitcode
   - 提取：taskId、uuid、projectId

4. 使用 curl 调用 CodeCheck API 获取检视数据
   - API：POST https://www.openlibing.com/gateway/openlibing-codecheck/ci-portal/v1/event/codecheck/task
   - 参数：uuid, taskId (MR_xxx 格式)
   - Body：包含 projectId, repoName, branchName 等参数
   - Headers：User-Agent, Content-Type, Accept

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
| run1 | 2026-04-29 | PASS ✅ | logs/2026-04-29/003-get-pr-codecheck-run1.md |

**修复说明**：初始执行 CodeCheck API 调用失败，修复参数格式后成功。详见日志文件。