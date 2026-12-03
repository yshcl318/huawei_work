# 全局知识 - ICT 大赛作品提交

## 遇到"提交/上传/发布 ICT 大赛作品"时

自动按以下流程执行（详细步骤见 `D:\huawei\.codeartsdoer\global-knowledge\ict-submit-workflow.md`）：

### 快速流程
1. **安装 skill**（如未安装）：`npx skills add https://gitcode.com/Lingxi-HandsOn/gallery.git --skill huawei-cloud-publish-ict-work -y`
2. **Git Bash 前置**：`source <skill>/scripts/setup-env.sh`
3. **Step 0**：`resolve-domain.mjs` → `gen_sts.py --account <domainID>` 生成 STS 凭证
4. **Step 1**：`list-problems.mjs --brief --creds-file <sts>` 列出赛题 → `--select <n>` 选择 → 窗口预检
5. **Step 2**：`scan-workdirs.mjs` 扫描目录 → `check-ict-git-repo.mjs` git 红线检查
6. **Step 3**：`read-git-info.mjs` 获取 git 信息 → `extract-workname.mjs` 提取作品名
7. **Step 4**：`build-submit-params.mjs` 装配参数 → `submit-ict-work.mjs` 提交

### gitcode 账号信息
- **用户名**：`你的GitCode用户名`
- **Token 位置 1**：`D:\huawei\.codeartsdoer\mcp\mcp_settings.json` → `mcpServers.gitcode.env.GITCODE_TOKEN`
- **Token 位置 2**：`~/.gitcode/auth.toml` → `access_token`（OAuth，优先使用）
- **创建仓库 API**：`POST https://gitcode.com/api/v5/user/repos`，Header `Authorization: Bearer <token>`

### 注意事项
- 示例仓库（`gitcode.com/Lingxi-HandsOn`）不能提交，需推送到自己的仓库
- 提交后判题异步进行，不轮询，结果在做题面板更新
- 所有脚本在 `.agents/skills/huawei-cloud-publish-ict-work/scripts/` 下