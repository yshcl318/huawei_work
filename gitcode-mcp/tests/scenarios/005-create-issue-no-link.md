# 测试场景：为PR创建Issue但不关联

---

## 场景信息

**场景编号**：005-create-issue-no-link
**创建日期**：2026-04-29
**目标仓库**：cann/ops-transformer
**目标PR**：#4769
**测试目的**：验证能正确为 PR 创建 Issue，但不在 PR 描述中关联该 Issue

---

## 操作步骤

1. 获取 PR 详情信息
   - 工具：`gitcode_get_pull`
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 验证点：返回 PR 基本信息（状态、标题、修改内容）

2. 分析 PR 内容，确定 Issue 类型
   - 操作：根据 PR 标题和修改内容判断 Issue 类型
   - PR #4769 标题：`refactor(common): merge tiling_base into op_host (Phase 2)`
   - 验证点：确定 Issue 类型为 `[Requirement]`（重构需求）

3. 创建 Issue
   - 工具：`gitcode_create_issue`
   - 参数：
     - owner="cann"
     - repo="ops-transformer"
     - title="[Requirement]: common 目录重构 - tiling_base 合入 op_host (Phase 2)"
     - body=使用需求建议模板填写
     - **不传递 labels 参数**
   - 验证点：成功创建 Issue，返回 Issue 编号和链接

4. 分配 Issue 给自己
   - 工具：`gitcode_create_issue_comment`
   - 参数：owner="cann", repo="ops-transformer", number={新Issue编号}, body="/assign @hello_simida"
   - 验证点：成功分配 Issue

5. **关键验证**：确认未在 PR 中关联 Issue
   - 操作：检查 PR 描述，确认未包含 `Closes #XXX` 或 `Fixes #XXX`
   - 验证点：PR 描述不包含 Issue 关联语句

---

## 预期结果

- 步骤1：成功获取 PR #4769 基本信息
- 步骤2：正确判断 Issue 类型为 `[Requirement]`
- 步骤3：成功创建 Issue，返回 Issue 编号
- 步骤4：成功分配 Issue 给自己
- 步骤5：确认 PR 描述不包含 Issue 关联语句

---

## 关注点

- 工具名称：gitcode_get_pull, gitcode_create_issue, gitcode_create_issue_comment
- **Issue 类型匹配**：PR 是重构类型，Issue 应使用 `[Requirement]` 模板，不是 `[Bug-Report]`
- **labels 参数**：不要传递 labels 参数，避免 403 权限错误
- **关联验证**：不在 PR 描述中写 `Closes #XXX` 或 `Fixes #XXX`
- Issue 模板：使用 CANN 社区需求建议模板

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Bot 命令触发方式正确

```
执行测试场景：005-create-issue-no-link

目标：为 PR cann/ops-transformer#4769 创建 Issue，但不进行关联

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：
1. 使用 gitcode_get_pull 工具获取 PR #4769 基本信息
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 记录：PR 标题、修改内容概要

2. 分析 PR 内容，确定 Issue 类型
   - PR 标题：refactor(common): merge tiling_base into op_host (Phase 2)
   - 判断：这是重构类型的 PR，Issue 应使用 [Requirement] 模板
   - 注意：不要使用 [Bug-Report] 模板，类型不匹配

3. 使用 gitcode_create_issue 工具创建 Issue
   - 参数：
     owner="cann"
     repo="ops-transformer"
     title="[Requirement]: common 目录重构 - tiling_base 合入 op_host (Phase 2)"
     body="## Background（背景信息）
     
common 目录下 tiling_base 相关文件需要整理重构，合入 op_host 目录以提高代码组织性和可维护性。这是 Phase 2 阶段的重构工作。
     
## Benefit / Necessity（价值/作用）
     
- 提高代码目录结构的清晰度
- 减少 tiling_base 与 op_host 的重复代码
- 方便后续维护和扩展
     
## Design（设计方案）
     
将 tiling_base 目录下的核心文件迁移到 op_host 目录，更新相关 include 路径，确保编译和功能正常。"
   
   - **关键注意**：不要传递 labels 参数！否则会触发 403 错误
   - 记录：返回的 Issue 编号、Issue URL

4. 使用 gitcode_create_issue_comment 工具分配 Issue
   - 参数：owner="cann", repo="ops-transformer", number={新Issue编号}, body="/assign @hello_simida"
   - 注意：仅使用 /assign 命令，不要使用 /kind、/priority 等标签命令
   - 记录：分配结果

5. **关键验证**：确认未在 PR 中关联 Issue
   - 检查：PR #4769 的描述内容
   - 验证：PR 描述不包含 "Closes #{Issue编号}" 或 "Fixes #{Issue编号}"
   - 记录：验证结果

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
- **最后验证**：确认 Issue 已创建，但未关联到 PR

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

## 关键验证
- Issue 编号：#XXX
- Issue URL：https://gitcode.com/cann/ops-transformer/issues/XXX
- Issue 是否创建成功：YES ✅
- PR 是否关联 Issue：NO ✅（预期行为）
- PR 描述内容：[确认不包含 Closes/Fixes 语句]

请开始执行测试，使用GitCode MCP工具完成所有操作。
```

---

## 执行记录

| 执行编号 | 日期 | 状态 | 日志文件 |
|----------|------|------|----------|
| run1 | 2026-04-29 | PASS ✅ | logs/2026-04-29/005-create-issue-no-link-run1.md |

**测试结果**：Issue #2176 创建成功，PR #4769 未关联新 Issue（符合预期）。