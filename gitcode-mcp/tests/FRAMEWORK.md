# GitCode MCP 测试框架

测试驱动的skill+mcp工具优化框架，用于系统性发现和修复工具问题。

## 目录结构

```
tests/
├── FRAMEWORK.md           # 本文档：测试框架说明
├── scenarios/             # 测试场景定义
│   ├── template.md        # 测试场景模板
│   ├── 01-create-pr.md    # 场景：创建PR
│   ├── 02-close-pr.md     # 场景：关闭PR
│   └── ...                # 更多场景
├── logs/                  # 测试执行日志
│   └── 2026-04-28/        # 按日期归档
│       ├── 01-create-pr-run1.md
│       ├── 01-create-pr-run2.md
│       └── 02-close-pr-run1.md
└── reports/               # 测试分析报告
    └── optimization-001.md
```

## 测试流程

### Phase 1: 定义测试场景

从 `scenarios/template.md` 复制，填写：
- 场景名称
- 目标仓库
- 操作步骤
- 预期结果
- 关注点

### Phase 2: 执行测试

使用 subagent 执行测试场景：
```
主agent → 下发测试prompt → subagent执行 → 返回执行日志
```

执行prompt模板见 `scenarios/template.md` 中的"执行Prompt"部分。

### Phase 3: 分析问题

根据执行日志分类问题：
- **API错误**：GitCode API返回错误（status 40x/50x）
- **参数问题**：工具参数格式/类型错误
- **权限问题**：Token权限不足（403）
- **描述问题**：工具描述不清晰导致AI误用
- **网络问题**：连接失败/超时
- **Skill问题**：Skill指令不明确

### Phase 4: 实施优化

根据问题类型修改：
- **server.py**：错误处理、重试机制、工具描述
- **SKILL.md**：流程描述、工具速查表、触发条件

### Phase 5: 验证效果

重新执行测试场景，对比优化前后：
- 成功率变化
- 错误信息清晰度
- 执行效率（token消耗、响应时间）

## 测试命令

在Claude Code中执行测试：
```
执行测试场景 [场景编号]
例如：执行测试场景 01-create-pr
```

## 已完成的优化

| 优化ID | 日期 | 问题 | 解决方案 | 文件 |
|--------|------|------|----------|------|
| 001 | 2026-04-28 | 错误响应无结构 | ErrorResponse TypedDict | server.py:20-26 |
| 002 | 2026-04-28 | 无连接池 | 全局ClientSession | server.py:34-42 |
| 003 | 2026-04-28 | 无重试机制 | 3次重试+指数退避 | server.py:89-100 |
| 004 | 2026-04-28 | head参数描述不清 | 格式说明+示例 | server.py:1008-1051 |
| 005 | 2026-04-28 | labels参数403 | 安全警告+示例 | server.py:716-761 |
| 006 | 2026-04-28 | state参数名不匹配 | 改为state_event | server.py:1099-1121 |

## 贡献测试场景

添加新测试场景：
1. 从 `scenarios/template.md` 复制
2. 填写场景详情
3. 文件命名：`{编号}-{简短名称}.md`
4. 提交后通知agent执行测试