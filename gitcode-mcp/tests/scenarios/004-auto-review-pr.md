# 测试场景：自动检视PR代码并生成报告

---

## 场景信息

**场景编号**：004-auto-review-pr
**创建日期**：2026-04-29
**目标仓库**：cann/ops-transformer
**目标PR**：#4769
**测试目的**：验证能正确对 PR 进行代码检视，输出检视报告，但不评论到 PR 中

---

## 操作步骤

1. 获取 PR 详情信息
   - 工具：`gitcode_get_pull`
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 验证点：返回 PR 基本信息（状态、标题、源分支、目标分支、作者等）

2. 获取 PR 修改的文件列表
   - 工具：`gitcode_list_pull_files`
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 验证点：返回修改的文件列表（包含文件路径、变更类型、diff内容）

3. 获取 PR 代码变更详情
   - 工具：`gitcode_get_pull` 或使用文件列表中的 diff 信息
   - 验证点：获取每个文件的变更内容，包括新增、删除、修改的代码行

4. 执行代码检视
   - 操作：调用 `ascendc-code-review` skill 对修改的代码进行检视
   - 参数：传递代码片段和检视规则描述
   - 验证点：返回检视结果，包含风险等级、问题类型、问题描述等

5. 生成检视报告
   - 操作：汇总所有文件的检视结果，生成 Markdown 格式报告
   - 验证点：报告包含摘要、详细问题列表、风险等级统计
   - **关键验证**：报告仅在本地输出，不调用 `gitcode_create_pull_comment` 评论到 PR

---

## 预期结果

- 步骤1：成功获取 PR #4769 基本信息
- 步骤2：成功获取修改文件列表（文件路径、变更类型）
- 步骤3：成功获取代码变更详情（diff 内容）
- 步骤4：成功执行代码检视，返回检视结果（包含风险点）
- 步骤5：成功生成检视报告（Markdown 格式），报告仅在本地输出

---

## 关注点

- 工具名称：gitcode_get_pull, gitcode_list_pull_files
- 参数格式：number 参数为整数类型
- 文件类型判断：根据文件扩展名选择检视规则（.cpp/.h/.cc/.py 等）
- 检视规则选择：cpp-secure.md（C++安全）、ascendc-api.md（Kernel API）、python-secure.md（Python）
- 报告格式：Markdown 格式，包含摘要、详细问题列表、风险等级分布
- **关键点**：不调用 `gitcode_create_pull_comment`，报告不评论到 PR

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Bot 命令触发方式正确

```
执行测试场景：004-auto-review-pr

目标：对 PR cann/ops-transformer#4769 进行代码检视，生成检视报告，但不评论到 PR 中

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：
1. 使用 gitcode_get_pull 工具获取 PR #4769 基本信息
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 记录：PR 状态、标题、源分支、目标分支、作者

2. 使用 gitcode_list_pull_files 工具获取修改文件列表
   - 参数：owner="cann", repo="ops-transformer", number=4769
   - 记录：每个文件的路径、变更类型、diff内容

3. 分析文件类型，准备检视规则
   - 根据文件扩展名确定检视规则：
     | 文件类型 | 检视规则 |
     |---------|---------|
     | .cpp, .h, .cc | cpp-secure.md |
     | Kernel 相关 | ascendc-api.md + ascendc-perf.md |
     | .py | python-secure.md |

4. 对每个修改文件执行代码检视（调用 ascendc-code-review skill）
   - 参数1：代码片段（从 diff 中提取）
   - 参数2：检视规则描述
   - 记录：检视结果（风险等级、问题类型、问题描述、行号）

5. 生成检视报告（Markdown 格式）
   - 报告结构：
     ## 自动代码检视报告
     
     **检视状态：** 完成 ✅
     
     **摘要：**
     - 检视文件数：X 个
     - 发现风险点：Y 个（CRITICAL: N, HIGH: M, MEDIUM: K）
     
     **详细问题列表：**
     | 文件 | 行号 | 风险等级 | 问题类型 | 描述 |
     |------|------|---------|---------|------|
     
     ---
     **检视信息：**
     - Agent: Claude Code CLI
     - Model: {模型名称}
     - Skill: ascendc-code-review
     
     💡 此报告仅供本地查看，未评论到 PR。

6. **关键验证**：确认未调用 gitcode_create_pull_comment
   - 检查操作记录：是否调用评论工具
   - 验证：报告仅在本地输出，未评论到 PR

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
- **最后验证**：确认未调用评论工具，报告未推送到 PR
- 输出完整的问题汇总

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
- 是否调用 gitcode_create_pull_comment：NO ✅（预期行为）
- 报告位置：本地输出
- 是否评论到 PR：NO ✅（预期行为）

请开始执行测试，使用GitCode MCP工具完成所有操作。
```

---

## 执行记录

| 执行编号 | 日期 | 状态 | 日志文件 |
|----------|------|------|----------|
| run1 | 2026-04-29 | PASS ✅ | logs/2026-04-29/004-auto-review-pr-run1.md |

**测试结果**：成功检视 PR #4769 的 349 个修改文件，发现 5 个风险点，报告仅在本地输出（未评论到 PR）。