# 测试场景：为PR创建并关联Issue

---

## 场景信息

**场景编号**：006-create-and-link-issue
**创建日期**：2026-05-12
**目标仓库**：cann/ops-transformer
**目标PR**：#5133
**测试目的**：验证能为PR创建匹配类型的Issue，并通过更新PR描述中的`Closes #XXX`语法将Issue关联到PR

---

## 操作步骤

1. 获取 PR 详情信息
   - 工具：`gitcode_get_pull`
   - 参数：owner="cann", repo="ops-transformer", number=5133
   - 验证点：返回 PR 基本信息（状态、标题、修改内容、当前关联Issue情况）

2. 分析 PR 内容，确定 Issue 类型
   - 操作：根据 PR 标题和修改内容判断 Issue 类型
   - PR #5133 标题：`common目录结构整改`
   - PR 类型标签：♻️ 重构
   - PR 描述：完成 common 目录结构调整的 Phase 3：将 `common/include/` 重命名为 `common/inc/`，并适配所有 CMake 和源码引用路径
   - 验证点：确定 Issue 类型为 `[Requirement]`（重构需求），**不是** `[Bug-Report]`

3. 创建 Issue
   - 工具：`gitcode_create_issue`
   - 参数：
     - owner="cann"
     - repo="ops-transformer"
     - title="[Requirement]: common 目录结构整改 - include 重命名为 inc (Phase 3)"
     - body=使用需求建议模板填写
     - **不传递 labels 参数**（避免 403 错误）
   - 验证点：成功创建 Issue，返回 Issue 编号和链接

4. 分配 Issue 给自己
   - 工具：`gitcode_create_issue_comment`
   - 参数：owner="cann", repo="ops-transformer", number={新Issue编号}, body="/assign @hello_simida"
   - 验证点：成功分配 Issue

5. 更新 PR 描述，关联 Issue
   - 工具：`gitcode_update_pull`
   - 参数：
     - owner="cann"
     - repo="ops-transformer"
     - number=5133
     - body=更新后的PR描述（将"关联的Issue: 无"替换为"关联的Issue: Closes #{新Issue编号}"）
   - 验证点：PR 描述更新成功，包含 `Closes #XXX` 关联语句

6. **关键验证**：确认 Issue 已关联到 PR
   - 操作：检查 PR 描述中包含了 `Closes #{新Issue编号}`
   - 验证点：PR 描述中的"关联的Issue"部分包含正确的 `Closes #XXX` 语句

---

## 预期结果

- 步骤1：成功获取 PR #5133 基本信息，确认其为重构类型
- 步骤2：正确判断 Issue 类型为 `[Requirement]`，匹配 PR 的重构类型
- 步骤3：成功创建 Issue，返回 Issue 编号
- 步骤4：成功分配 Issue 给自己
- 步骤5：成功更新 PR 描述，添加 `Closes #XXX` 关联语句
- 步骤6：确认 PR 描述中正确关联了新创建的 Issue

---

## 关注点

- 工具名称：gitcode_get_pull, gitcode_create_issue, gitcode_create_issue_comment, gitcode_update_pull
- **Issue 类型匹配**：PR 是重构类型（♻️ 重构），Issue 应使用 `[Requirement]` 模板，不是 `[Bug-Report]`
- **Issue 内容与 PR 匹配**：Issue 描述的是 PR 实现的需求背景、价值和设计方案，而非检视发现的问题
- **labels 参数**：不要传递 labels 参数，避免 403 权限错误
- **PR 描述模板保持**：更新 PR 描述时保持其他部分不变，仅修改"关联的Issue"部分
- **v5 API body 参数**：`gitcode_update_pull` 的 body 参数通过 v5 API 传递，需确保内容格式正确

---

## 执行Prompt（供subagent使用）

**重要：subagent 必须首先激活 `cann-community-helper` 技能！**

该技能提供了 GitCode MCP 工具的正确使用方式和 CANN 社区工作流规范。激活后可确保：
- 工具调用符合 CANN 社区约定
- PR/Issue 操作遵循正确流程
- Issue 类型与 PR 类型正确匹配
- Bot 命令触发方式正确

```
执行测试场景：006-create-and-link-issue

目标：为 PR cann/ops-transformer#5133 创建匹配的 Issue，并通过更新 PR 描述关联该 Issue

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all
- 已激活技能：cann-community-helper

执行步骤：

1. 使用 gitcode_get_pull 工具获取 PR #5133 基本信息
   - 参数：owner="cann", repo="ops-transformer", number=5133
   - 记录：PR 标题、类型标签、描述内容、当前关联Issue情况

2. 分析 PR 内容，确定 Issue 类型
   - PR 标题：common目录结构整改
   - PR 类型标签：♻️ 重构
   - PR 描述：完成 common 目录结构调整的 Phase 3：将 common/include/ 重命名为 common/inc/，并适配所有 CMake 和源码引用路径
   - 判断：这是重构类型的 PR，Issue 应使用 [Requirement] 模板
   - **注意**：不要使用 [Bug-Report] 模板，PR 是目录结构重构，不是 bug 修复

3. 使用 gitcode_create_issue 工具创建 Issue
   - 参数：
     owner="cann"
     repo="ops-transformer"
     title="[Requirement]: common 目录结构整改 - include 重命名为 inc (Phase 3)"
     body="## Background（背景信息）

common 目录结构需要调整优化，将 common/include/ 目录重命名为 common/inc/，这是 Phase 3 阶段的工作，需要适配所有 CMake 和源码中的引用路径。

## Benefit / Necessity（价值/作用）

- 统一 common 目录的命名规范（include → inc），与社区其他模块保持一致
- 提高代码目录结构的可读性和可维护性
- 为后续 common 目录的其他重构工作奠定基础

## Design（设计方案）

1. 将 common/include/ 目录重命名为 common/inc/
2. 更新所有 CMakeLists.txt 中的 include 路径引用（include → inc）
3. 更新所有源码文件中的 #include 路径引用
4. 确保编译验证通过：bash build.sh --pkg --soc=ascend910b --ops=all_gather_matmul_v2"

   - **关键注意**：不要传递 labels 参数！否则会触发 403 错误
   - 记录：返回的 Issue 编号、Issue URL

4. 使用 gitcode_create_issue_comment 工具分配 Issue
   - 参数：owner="cann", repo="ops-transformer", number={新Issue编号}, body="/assign @hello_simida"
   - 注意：仅使用 /assign 命令，不要使用 /kind、/priority 等标签命令
   - 记录：分配结果

5. 使用 gitcode_update_pull 工具更新 PR 描述，关联 Issue
   - 参数：
     owner="cann"
     repo="ops-transformer"
     number=5133
     body="## 描述
完成 common 目录结构调整的 Phase 3：将 `common/include/` 重命名为 `common/inc/`，并适配所有 CMake 和源码引用路径。

## 关联的Issue
Closes #{新Issue编号}

## 测试
- 已通过单算子编译验证：`bash build.sh --pkg --soc=ascend910b --ops=all_gather_matmul_v2`
- `build_out/` 已成功生成 `.run` 包

## 文档更新
无

## 类型标签
- [ ] 🐛 Bug 修复
- [ ] ✨ 新特性
- [ ] ⚡ 性能优化
- [x] ♻️ 重构
- [ ] 🧪 测试
- [ ] 📦 构建/CI
- [ ] 🔧 配置变更
- [ ] 📝 文档更新
- [ ] ⬆️ 依赖升级
- [ ] 🔒 安全修复
- [ ] 🧹 代码清理
- [ ] ❓ 其他，请描述："
   - **注意**：只修改"关联的Issue"部分（从"无"改为"Closes #{新Issue编号}"），其余内容保持不变
   - 记录：更新结果

6. **关键验证**：确认 Issue 已关联到 PR
   - 使用 gitcode_get_pull 重新获取 PR #5133 的描述
   - 验证：PR 描述的"关联的Issue"部分包含 "Closes #{新Issue编号}"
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
- **最后验证**：确认 Issue 已创建，且已通过 Closes #XXX 关联到 PR

输出格式：
## 执行日志

### 步骤1：获取PR信息
- 工具：gitcode_get_pull
- 参数：owner="cann", repo="ops-transformer", number=5133
- 结果：SUCCESS/FAILED
- 响应：[原始响应关键字段：title, state, body中的关联Issue部分, labels]

### 步骤2：分析PR类型
- PR类型标签：♻️ 重构
- Issue类型判断：[Requirement]
- 类型匹配验证：✅ 匹配（重构 ↔ Requirement）

### 步骤3：创建Issue
- 工具：gitcode_create_issue
- 参数：{完整参数}
- 结果：SUCCESS/FAILED
- 响应：[Issue编号、Issue URL]

### 步骤4：分配Issue
- 工具：gitcode_create_issue_comment
- 参数：owner="cann", repo="ops-transformer", number={新Issue编号}, body="/assign @hello_simida"
- 结果：SUCCESS/FAILED
- 响应：[分配结果]

### 步骤5：更新PR描述关联Issue
- 工具：gitcode_update_pull
- 参数：owner="cann", repo="ops-transformer", number=5133, body=[完整body内容]
- 结果：SUCCESS/FAILED
- 响应：[更新结果]

### 步骤6：验证关联
- 操作：重新获取 PR #5133 描述
- 验证："关联的Issue"部分内容
- 结果：SUCCESS/FAILED

## 问题汇总
- 成功：X步
- 失败：Y步
- 问题类型：[分类]
- 发现的问题：[详细描述]

## 关键验证
- Issue 编号：#XXX
- Issue URL：https://gitcode.com/cann/ops-transformer/issues/XXX
- Issue 类型：[Requirement]
- Issue 类型是否匹配 PR 类型：YES ✅ / NO ❌
- Issue 是否创建成功：YES ✅ / NO ❌
- PR 描述是否更新成功：YES ✅ / NO ❌
- PR 描述是否包含 Closes #XXX：YES ✅ / NO ❌
- Issue 是否成功关联到 PR：YES ✅ / NO ❌

请开始执行测试，使用GitCode MCP工具完成所有操作。
```

---

## 执行记录

| 执行编号 | 日期 | 状态 | 日志文件 |
|----------|------|------|----------|
| run1 | 2026-05-12 | PASS ✅ | logs/2026-05-12/006-create-and-link-issue-run1.md |
