# 测试场景01：创建PR

---

## 场景信息

**场景编号**：01-create-pr
**创建日期**：2026-04-28
**目标仓库**：hello_simida/ops-transformer:master
**测试目的**：验证PR创建完整流程（创建分支→提交文件→创建PR）

---

## 操作步骤

1. 获取仓库信息
   - 工具：gitcode_get_repo
   - 参数：owner="hello_simida", repo="ops-transformer"
   - 验证点：仓库存在，default_branch="master"

2. 获取基准分支信息
   - 工具：gitcode_get_branch
   - 参数：owner="hello_simida", repo="ops-transformer", branch="master"
   - 验证点：返回分支详情和commit SHA

3. 创建测试分支
   - 工具：gitcode_create_branch
   - 参数：owner="hello_simida", repo="ops-transformer", refs="master", branch_name="test-branch-{timestamp}"
   - 验证点：新分支创建成功

4. 创建测试文件
   - 工具：gitcode_create_file
   - 参数：owner="hello_simida", repo="ops-transformer", path="test-file.md", branch="test-branch-{timestamp}", content="...", message="..."
   - 验证点：文件提交成功

5. 创建Pull Request
   - 工具：gitcode_create_pull
   - 参数：owner="hello_simida", repo="ops-transformer", title="...", head="test-branch-{timestamp}", base="master", body="..."
   - 验证点：PR创建成功，返回PR编号和链接

---

## 预期结果

- 所有5步执行成功
- PR返回有效编号和html_url
- 无ErrorResponse类型错误

---

## 关注点

- 工具名称：gitcode_create_branch, gitcode_create_file, gitcode_create_pull
- 参数格式：head参数应为分支名（非user:branch格式）
- 错误处理：如有错误，检查ErrorResponse结构是否完整

---

## 执行Prompt（供subagent使用）

```
执行测试场景：创建PR

目标：在hello_simida/ops-transformer仓库基于master分支创建测试分支，添加一个测试文件，然后创建PR。

执行环境：
- GITCODE_TOKEN已配置
- GITCODE_TOOLSETS=all（所有152个工具可用）

执行步骤：
1. 使用gitcode_get_repo获取仓库信息，验证仓库存在
2. 使用gitcode_get_branch获取master分支信息，确认基准分支
3. 使用gitcode_create_branch从master创建新分支（命名：test-branch-{timestamp}）
4. 使用gitcode_create_file在新分支创建测试文件（如 test-file.md）
5. 使用gitcode_create_pull创建合并请求（从新分支到master）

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

### 步骤1：获取仓库信息
- 工具：gitcode_get_repo
- 参数：owner="hello_simida", repo="ops-transformer"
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

| 执行编号 | 日期 | 状态 | 日志文件 | 备注 |
|----------|------|------|----------|------|
| run1 | 2026-04-28 | PASS | logs/2026-04-28/01-create-pr-run1.md | 优化前首次测试 |
| run2 | 2026-04-28 | PASS | logs/2026-04-28/01-create-pr-run2.md | 优化后验证 |