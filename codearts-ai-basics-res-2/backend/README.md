# 在线考试系统 后端服务

> 毕业设计「在线考试系统」后端，基于 **Node.js(Express 4) + MySQL 8.0**，采用分层架构（Routes → Controllers → Services → Models），实现题库管理、在线答题、自动阅卷、成绩统计等核心功能。

## 项目介绍

本服务为在线考试系统提供 RESTful API，覆盖 43 个接口、10 个业务模块：

| 模块 | 接口数 | 主要功能 |
|------|--------|---------|
| 认证模块 | 4 | 登录(JWT)、登出、修改密码、个人信息 |
| 用户管理 | 6 | 用户CRUD、批量导入、重置密码（管理员） |
| 题库管理 | 7 | 题库CRUD、题目CRUD(单选/多选/判断/填空)、批量导入（教师） |
| 试卷管理 | 6 | 试卷列表、手工组卷、随机组卷、试卷CRUD（教师） |
| 考试管理 | 7 | 发布考试、进入考试、实时监控、强制交卷、延时（教师/学生） |
| 答题模块 | 3 | 答题暂存、提交试卷、切屏上报（学生） |
| 阅卷管理 | 3 | 自动阅卷、填空复核、发布成绩（教师） |
| 成绩统计 | 5 | 成绩列表、分布统计、班级对比、知识点分析、导出（教师） |
| 学生成绩 | 4 | 我的成绩、成绩详情、考试记录、答卷回顾（学生） |
| 系统管理 | 4 | 系统配置、操作日志、登录日志、数据备份（管理员） |

### 角色权限（RBAC）

| 角色 | 可访问模块 |
|------|-----------|
| ADMIN（管理员） | 用户管理、系统配置、日志、备份 |
| TEACHER（教师） | 题库、试卷、考试监控、阅卷、成绩统计 |
| STUDENT（学生） | 在线考试、成绩查询、考试记录 |

## 环境要求

- **Node.js** >= 18.0.0（使用 ES Module 语法）
- **MySQL** >= 8.0（字符集 utf8mb4）
- **npm** >= 9.0.0

## 安装步骤

```bash
# 1. 进入后端目录
cd backend

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env，填入数据库连接信息、JWT密钥等

# 4. 初始化数据库（执行 DDL 建表 + 写入初始数据）
npm run init-db

# 5. 启动服务
npm start          # 生产启动
npm run dev        # 开发模式（文件变更自动重启）
```

## 配置说明（环境变量）

所有配置通过 `.env` 文件注入，详见 `.env.example`：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `PORT` | 服务监听端口 | 3000 |
| `NODE_ENV` | 运行环境 | development |
| `DB_HOST` | MySQL 主机 | localhost |
| `DB_PORT` | MySQL 端口 | 3306 |
| `DB_USER` | MySQL 用户名 | root |
| `DB_PASSWORD` | MySQL 密码 | （需填写） |
| `DB_NAME` | 数据库名 | exam_db |
| `DB_POOL_SIZE` | 连接池大小 | 10 |
| `JWT_SECRET` | JWT 签名密钥 | （需修改） |
| `JWT_EXPIRES_IN` | JWT 有效期(秒) | 7200 |
| `CORS_ORIGIN` | 允许的前端来源 | http://localhost:5173 |
| `PASSWORD_MIN_LENGTH` | 密码最小长度 | 6 |
| `LOGIN_FAIL_LOCK_THRESHOLD` | 登录失败锁定阈值 | 5 |
| `LOGIN_LOCK_MINUTES` | 账号锁定时长(分钟) | 30 |
| `LOG_LEVEL` | 日志级别 | info |

## 启动命令

```bash
npm start          # 启动生产服务
npm run dev        # 开发模式（--watch 热重载）
npm run init-db    # 初始化数据库（建表+初始数据）
```

启动成功后控制台输出：
```
[INFO] 在线考试系统后端已启动
[INFO] 监听端口: 3000
[INFO] 环境: development
[INFO] API 基础路径: /api
```

## API 文档说明

- **接口契约**：完整 OpenAPI 3.0 契约见 `../design/api-contract.yaml`（43 个接口）。
- **基础路径**：所有接口统一前缀 `/api`，例如登录接口完整路径为 `POST http://localhost:3000/api/auth/login`。
- **鉴权方式**：JWT Bearer Token。除登录接口外，所有接口需在请求头携带 `Authorization: Bearer {token}`。
- **统一响应格式**：

```json
{
  "code": 0,
  "message": "操作成功",
  "data": { }
}
```

- **错误码体系**：

| code | HTTP | 含义 |
|------|------|------|
| 0 | 200 | 成功 |
| 40001 | 400 | 参数校验失败 |
| 40101 | 401 | 未认证/令牌失效 |
| 40301 | 403 | 无权限访问 |
| 40401 | 404 | 资源不存在 |
| 40901 | 409 | 业务冲突 |
| 42301 | 423 | 账号被锁定 |
| 50000 | 500 | 服务器内部错误 |

## 目录结构说明

```
backend/
├── package.json              # 依赖与脚本
├── .env.example              # 环境变量示例
├── .gitignore
├── README.md                 # 本文档
├── src/
│   ├── app.js                # Express 应用入口（中间件装配+路由挂载+启动）
│   ├── config/
│   │   └── database.js       # MySQL 连接池配置（mysql2/promise）
│   ├── routes/               # 路由层：HTTP 路由分发
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── question.routes.js
│   │   ├── paper.routes.js
│   │   ├── exam.routes.js
│   │   ├── score.routes.js
│   │   └── admin.routes.js
│   ├── controllers/          # 控制器层：参数校验 + 调用 Service + 响应封装
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── question.controller.js
│   │   ├── paper.controller.js
│   │   ├── exam.controller.js
│   │   ├── score.controller.js
│   │   └── admin.controller.js
│   ├── services/             # 业务逻辑层：核心业务 + 事务边界
│   │   ├── auth.service.js
│   │   ├── user.service.js
│   │   ├── question.service.js
│   │   ├── paper.service.js
│   │   ├── exam.service.js
│   │   ├── score.service.js
│   │   └── admin.service.js
│   ├── models/               # 数据模型层：SQL 查询封装（参数化查询）
│   │   ├── user.model.js
│   │   ├── question.model.js
│   │   ├── paper.model.js
│   │   ├── exam.model.js
│   │   ├── score.model.js
│   │   └── log.model.js
│   ├── middleware/           # 中间件层
│   │   ├── auth.middleware.js    # JWT 鉴权
│   │   ├── role.middleware.js    # RBAC 角色权限
│   │   ├── error.middleware.js   # 统一错误处理
│   │   └── audit.middleware.js   # 操作审计日志
│   └── utils/                # 工具层
│       ├── response.js       # 统一响应格式
│       ├── validator.js      # Joi 参数校验封装
│       ├── logger.js         # 控制台分级日志
│       ├── bcrypt.js         # 密码哈希工具
│       └── jwt.js            # JWT 签发/校验工具
└── scripts/
    └── init-db.js            # 数据库初始化脚本（建表+初始数据）
```

### 分层调用链

```
HTTP 请求 → Middleware(auth/rbac/audit) → Route 匹配
         → Controller(参数校验) → Service(业务+事务) → Model(数据访问)
         → MySQL → 逐层返回 → Controller 封装统一响应
```

## 技术要点

- **ES Module**：全量使用 `import/export` 语法（`package.json` 设置 `"type": "module"`）。
- **MySQL 连接池**：`mysql2/promise` 创建连接池，所有查询参数化，防止 SQL 注入。
- **JWT 鉴权**：HS256 算法，payload 含 `{ userId, role }`，有效期 2 小时。
- **密码加密**：`bcryptjs` 加盐哈希（cost=10），禁止明文存储。
- **参数校验**：`joi` 在 Controller 层校验请求体/查询参数。
- **RBAC 权限**：`role.middleware.js` 声明接口所需角色，越权返回 403。
- **统一错误处理**：`error.middleware.js` 捕获异常并转换为统一响应格式。
- **逻辑删除**：用户、题目、题库等采用 `is_deleted` 标记，保留审计追溯。

## 默认账号

数据库初始化后内置管理员账号（密码可在 `scripts/init-db.js` 中修改）：

| 账号 | 密码 | 角色 |
|------|------|------|
| admin | admin123 | ADMIN |

## 许可证

MIT