# TripStar 源码方式部署操作手册

本目录（`TripStar\deploy`）提供以源码方式安装依赖、构建、启动、体检、验证与清理的 PowerShell 编排脚本。
**不修改任何业务源码**（`backend\`、`frontend\` 保持原样）。

## 一、环境前提

| 项 | 要求 | 本机现状 |
|---|---|---|
| 操作系统 | Windows | Win32 |
| PowerShell | 5.1+ | 5.1 |
| Python | 3.10+ 且含 `venv` 模块 | 3.14.2（系统 `Python314`）；`D:\IDA_Pro_8.3\python311` 为精简版、无 `venv`，脚本自动跳过 |
| Node.js | 18+ | v20.19.5 |
| npm | 随 Node 提供 | `D:\huawei\codearts-ai-basics-res\.tools\nodejs\npm.cmd` |
| uv | 可选 | **未安装**，脚本自动回退 `venv + pip` |
| pip 镜像 | 可选 | 默认使用清华源 `https://pypi.tuna.tsinghua.edu.cn/simple` |
| npm 镜像 | 可选 | 默认使用 `https://registry.npmmirror.com` |

## 二、工作目录约定

- 工作根目录：`D:\huawei`（脚本自动按 `deploy` 的上级、上上级推导，无需硬编码）
- 专属目录：`D:\huawei\TripStar`
- 部署产物（`.venv`、`node_modules`、`dist`、`logs`、`*.pid`）全部落在专属目录内

## 三、统一入口

```powershell
# 在 TripStar\deploy 目录下执行
powershell -ExecutionPolicy Bypass -File .\deploy.ps1 <子命令>
```

| 子命令 | 说明 | 主要参数 |
|---|---|---|
| `install` | 安装后端（Python + Node 签名引擎）与前端依赖，幂等 | `-PythonExe <path>`（透传需直接调用子脚本） |
| `start` | 启动后端与前端 | `-Mode dev\|build\|preview`（默认 dev）、`-Port 8000` |
| `stop` | 停止本项目后端 / 前端进程 | 无 |
| `doctor` | 必填配置体检 | `-Json` 输出结构化结果 |
| `verify` | 运行验证（`/health`、`/docs`、前端页面） | `-Port 8000` |
| `clean` | 清理根目录临时产物 | `-WhatIf` 仅预览 |

也可直接调用子脚本（独立使用）：

```powershell
.\install-backend.ps1 -PythonExe "D:\IDA_Pro_8.3\python311\python.exe"
.\install-backend.ps1 -UseUv          # 有 uv 时优先 uv
.\install-frontend.ps1
.\start-backend.ps1 -Port 8000 -BindHost 0.0.0.0
.\start-frontend.ps1 -Mode dev
.\doctor.ps1 -Json
.\verify.ps1 -BackendPort 8000 -FrontendUrl http://localhost:5173
.\stop-all.ps1 -Force
.\clean-temp.ps1 -WhatIf
```

## 四、配置填写清单

首次执行 `start` 或 `doctor` 时，若 `.env` 缺失会自动从对应 `.env.example` 生成模板，随后请补全：

**后端** `TripStar\backend\.env`

| 配置项 | 必填 | 说明 |
|---|---|---|
| `LLM_API_KEY` | 是 | 大模型 API Key |
| `LLM_BASE_URL` | 是 | 兼容 OpenAI 格式的服务地址 |
| `LLM_MODEL_ID` | 是 | 模型名称（需支持结构化输出） |
| `VITE_AMAP_WEB_KEY` | 是 | 高德 **Web 服务** Key（后端 REST） |
| `XHS_COOKIE` | 是 | 小红书网页端登录 Cookie |
| `GOOGLE_MAPS_API_KEY` | 否 | 启用 Google 地图引擎 |
| `GOOGLE_MAPS_PROXY` | 否 | Google Maps 后端代理（HTTP/SOCKS5） |

**前端** `TripStar\frontend\.env`

| 配置项 | 必填 | 说明 |
|---|---|---|
| `VITE_API_BASE_URL` | 否 | 默认 `http://localhost:8000`；同源部署可留空 |
| `VITE_AMAP_WEB_JS_KEY` | 是 | 高德 **Web端(JS API)** Key |
| `VITE_AMAP_SECURITY_JS_CODE` | 是 | 高德 JS API 安全密钥 JSCode |

> 密钥在**构建/启动时**注入：修改 `VITE_*` 后需重启 dev server 或重新 `build`。
> 真实密钥仅存于本地 `.env`（已被 `.gitignore` 忽略），脚本与日志均不输出密钥明文。

## 五、无密钥启动说明

缺少必填项时服务**不会崩溃**：`doctor` 会打印缺失清单，`start` 会继续启动（后端沿用非阻断配置校验语义）。
此类情况下行程规划、地图渲染等依赖密钥的功能不可用；补齐 `.env` 后重启或在前端设置页动态填写即可。

## 六、常见异常处置

| 现象 | 原因 | 处置 |
|---|---|---|
| 提示"未找到 backend\.venv" | 未安装依赖 | 执行 `deploy.ps1 install` |
| 提示"端口已被占用" | 8000/5173/4173 被占用 | 释放端口或 `-Port` 换端口 |
| Python 版本不满足 | 低于 3.10 或解释器不含 `venv` | 用 `-PythonExe` 指定完整版 Python（本机精简版 3.11 不可用） |
| 依赖安装失败 | 网络/镜像源 | 检查网络后重试（保留已下载部分） |
| 前端地图提示未配置 Key | 缺 `VITE_AMAP_*` | 补全 `frontend\.env` 并重启前端 |
| 前端 5173 打不开 | dev server 未就绪 | 查看 `deploy\logs\frontend-dev-*.log` |
| 后端启动报 `WinError 10051` / `socket.socketpair` | Windows + Python 3.14 下 asyncio 自管道连回环被外部网络策略间歇拒绝 | 重新执行 `deploy.ps1 start` 即可（非项目缺陷） |

## 七、日志与运行状态

- 日志目录：`TripStar\deploy\logs\`
- PID 文件：`TripStar\deploy\backend.pid`、`frontend.pid`
- 常用命令：`deploy.ps1 stop` 停止服务；`deploy.ps1 clean -WhatIf` 预览清理
- 访问地址：后端 `http://localhost:8000`（文档 `/docs`，健康检查 `/health`）；前端 dev `http://localhost:5173`

## 八、本次实际部署验证记录

| 验收项 | 结果 |
|---|---|
| 工作目录 `D:\huawei` 下仅一个 `TripStar\` 专属目录，根部无项目临时产物 | ✅ 6 个临时文件已清理 |
| `deploy\` 提供全部子脚本，业务源码未被修改 | ✅ `backend\`、`frontend\` 保持原样 |
| 后端 `.venv`、`backend\node_modules`、`frontend\node_modules` 就绪且幂等复用 | ✅ 二次 `install` 返回 already satisfied / up to date |
| `npm run build` 产出 `frontend\dist`，页面源码无密钥明文 | ✅ dist 已产出（vite 构建通过） |
| 无密钥时 `start` 成功监听并输出缺失项清单 | ✅ 7 项必填缺失，服务仍启动 |
| `verify` 校验 `/health`、`/docs` 与前端页面 | ✅ 三项全部通过 |
| `clean -WhatIf` 预览 6 个一次性文件，执行后服务仍可运行 | ✅ 清理后再次 verify 通过 |
| `stop` 终止本项目进程且不误杀其他进程 | ✅ 后端进程树停止、端口释放 |

> 受限项说明：端到端“提交行程规划请求并返回结构化结果”需配置 LLM / 高德 / 小红书密钥后方可完整验证；当前无密钥，页面相关功能按降级提示处理。
## 九、隧道发布（DevBridge）

把 TripStar 暴露到公网供外部浏览器访问。默认暴露 **8000** 端口（后端同源托管 `frontend\dist`，页面与 API / WebSocket 同源）。

### 前置条件

1. **已取得可信的 DevBridge CLI 来源并完成安装**（来源 / 包名 / 版本 / 支持平台，见第十章 Q1/Q2）；
2. **操作者本人已完成登录**（登录须在本地交互完成；**禁止**把凭据粘贴到对话、命令、文档或日志）；
3. 本地服务就绪：`deploy.ps1 start -Mode build`（使 `frontend\dist` 存在、8000 可访问）。

### 命令示例

```powershell
# 探测 CLI 与索取来源（不安装）
.\deploy.ps1 tunnel -TunnelAction prepare

# 三项前置校验：CLI / 登录态 / 本地服务
.\deploy.ps1 tunnel -TunnelAction precheck

# 一条龙：precheck → create → host → verify → 交付信息
.\deploy.ps1 tunnel -TunnelAction start -TunnelName tripstar -ExpireHours 24

# 状态与剩余时长 / 重连核对 / 回收
.\deploy.ps1 tunnel -TunnelAction status
.\deploy.ps1 tunnel -TunnelAction reconnect
.\deploy.ps1 tunnel -TunnelAction stop

# 紧急停止（发现敏感信息可经公网读取时）
.\deploy.ps1 tunnel -TunnelAction stop -Reason SecurityRisk

# 本地验证顺带校验公网
.\deploy.ps1 verify -IncludeTunnel
```

### 退出码表

| 退出码 | 含义 | 处置 |
|---|---|---|
| 0 | 成功 | — |
| 1 | 前置失败（本地服务未就绪） | `deploy.ps1 start -Mode build` 后重试 |
| 20 | CLI 不可用 / 来源未确认 | 提供包名或官方下载地址、版本、支持平台；**不臆测安装** |
| 21 | 登录未完成 | 本人在本地执行登录后重跑 |
| 22 | 创建失败（参数形状未确证 / 平台报错） | 查看掩码后的错误摘要 |
| 23 | 无法取得 URL | URL 只从 CLI 输出解析，**不推测、不拼接** |
| 24 | 验证失败或受限 | 按失败分类处置；受限场景标注“受限未验证” |
| 25 | 有效期不被接受 | 确认平台有效期上限 |
| 26 | 托管不在线 | 检查端口冲突 / 权限 / 隧道 ID |
| 27 | 已到期 | 重新 `create` |
| 28 | 回收失败 | 按手工步骤 `taskkill /PID <pid> /T /F` + 平台释放 |

### 失败分类处置

| 阶段 | 输出要点 | 下一步 |
|---|---|---|
| 前置（20/21/1） | 明确缺失项，**不输出任何公网 URL** | 补来源 / 补登录 / 启服务 |
| 创建（22/23/25） | 掩码后的错误摘要与差异标注 | 核对参数形状与有效期 |
| 托管（26） | 平台状态 + PID 双证据结论 | 查看 `logs\tunnel-host-*.log` |
| 验证（24） | `DNS / 连接 / TLS / 非200 / 内容不匹配 / 平台错误页 / 受限` | 分类处置，未通过**不得**称“已验证” |
| 到期（27）/ 回收（28） | 到期提示与手工回收步骤 | 重建或人工释放 |

### 验证判定标准（重要）

公网页面判定必须**同时**满足：`HTTP 200` + 含 `<title>TripStar</title>` + 含 `<div id="app">` 或 `/assets/`。

> 仅“200”不足以通过：后端根路径在 `dist` 缺失时会返回 JSON 摘要（同样 200），该情况判为“内容不匹配”。

### 其他约定

- **URL 敏感性**：公网 URL 视同敏感信息，仅告知具体使用者；日志中一律显示为 `https://***.<根域>`。
- **5173 备选**：仅当显式传 `-TunnelPort 5173` 且“页面 + 接口转发”双验证通过才使用，否则**自动回退 8000**。
- **到期与重建**：有效期以平台实际返回值为准（请求 24h 但平台上限更短时如实标注）；到期后不再把 URL 当可用地址。
- **本机当前无 CLI 时的正确姿势**：执行 `prepare` / `precheck` 得到退出码 20，并提供 CLI 来源信息，**不要执行任何来源不明的安装命令**。

## 十、待确认项结案表（Q1~Q12）

| 编号 | 待确认项 | 当前状态 | 依据 / 处置 |
|---|---|---|---|
| Q1 | DevBridge 性质（第三方 / 内部平台） | **仍阻塞** | 本机无 `devbridge` 命令；未取得官方说明 |
| Q2 | 官方安装来源（包名 / 下载地址 / 版本） | **仍阻塞** | npm 同名包 `devbridge@0.1.0` 为 2018 年 homebridge 插件，与隧道无关 |
| Q3 | 登录方式（账号密码 / Token / SSO / 设备码） | **仍阻塞** | 由本人交互完成；不接收凭据参数 |
| Q4 | `create` 参数形状（`-e` 单位、端口参数） | 未确认 | 以 `devbridge --help` 为准；不可读时不拼参数（退出码 22） |
| Q5 | 隧道命名规则与长度限制 | 未确认 | 默认 `tripstar-<yyyyMMdd>`，仅字母数字与 `-` |
| Q6 | 公网 URL 形态与获取字段 | 未确认 | 只从 CLI 输出解析，不按隧道名推测（退出码 23） |
| Q7 | 单隧道 / 并发限制 | 未确认 | 已按“单隧道原则”实现：存在活动隧道时先复用或回收 |
| Q8 | 有效期上限（`-e 24` 是否被支持） | 未确认 | 以平台实际返回为准，差异如实标注（退出码 25） |
| Q9 | `host` 掉线后 URL 是否漂移 | 未确认 | `reconnect` 会核对并告知“地址不变/已变更” |
| Q10 | WebSocket 转发支持 | 未确认 | 默认标注“未验证”，不默认宣称可用 |
| Q11 | 暴露范围与额外访问控制 | 未确认 | 交付信息含暴露范围提示（平台随机子域 + 既有策略） |
| Q12 | 沙箱公网访问能力与受限标注 | 已按停止条件处置 | 本地回环被间歇拦截；受限场景标注“受限未验证”并给出外部复核命令 |

> 结论：**Q1/Q2/Q3 未确认前，隧道无法创建**，脚本将以退出码 20/21 停止且**不输出任何公网 URL**。

## 十一、目录归属说明

工作根 `D:\huawei` 下存在两处 `.codeartsdoer`，归属不同，**均不得删除或移动**：

| 路径 | 归属 | 说明 |
|---|---|---|
| `D:\huawei\.codeartsdoer` | **CodeArts 智能体工作区元数据** | 含 `.codebase`/`agents`/`mcp`/`rule`/`skills`/`specs`；`specs\tripstar_deployment\` 即本特性阶段文档归档处 |
| `D:\huawei\codearts-ai-basics-res\.codeartsdoer` | **另一个既有项目自身元数据** | 该项目与 TripStar 无关 |

TripStar 相关内容（源码、部署脚本、构建产物）**全部集中在唯一专属目录** `D:\huawei\TripStar\`。
`clean-temp.ps1` 已加 **deny-list 双重校验 + 父目录断言**：`.codeartsdoer`、`.merkle-snapshot.json`、`codearts-ai-basics-res` 以及隧道运行产物（`tunnel-state.json`、`tunnel.pid`、`logs\`）**永不进入待删清单**，且只删文件、不递归删目录。