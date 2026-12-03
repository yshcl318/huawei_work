# 在线考试系统 - 前端

> 基于 React 18 + Vite + Ant Design 的在线考试系统前端，面向高校教学场景，支持管理员/教师/学生三种角色，覆盖题库管理、在线答题、自动阅卷、成绩统计完整业务闭环。

## 项目介绍

本前端为「在线考试系统」的 Web 端单页应用（SPA），与后端 Node.js(Express) RESTful API 通过 OpenAPI 3.0 契约对接。

- **技术栈**：React 18 + Vite 5 + React Router v6 + Ant Design 5 + Axios + dayjs
- **状态管理**：React Context（认证状态）
- **UI 风格**：Ant Design 卡片式布局，简洁美观
- **鉴权方式**：JWT Bearer Token，请求拦截器自动注入，401 自动跳转登录
- **权限模型**：RBAC 路由守卫，按角色（ADMIN/TEACHER/STUDENT）限制可访问路由

## 环境要求

| 依赖 | 版本 |
|------|------|
| Node.js | >= 18 |
| npm | >= 9 |

## 安装步骤

```bash
# 1. 进入前端目录
cd frontend

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev
```

启动后默认打开 http://localhost:5173

## 配置说明

### 开发代理

`vite.config.js` 中配置了 `/api` 代理转发到后端 `http://localhost:3000`，开发环境无需处理跨域。

```js
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true
    }
  }
}
```

如后端地址不同，请修改 `vite.config.js` 中的 `target`。

### 后端依赖

前端依赖后端 API 服务，需先启动后端（默认端口 3000）。接口契约见 `design/api-contract.yaml`。

### 登录账号

系统内置角色账号（需后端初始化数据支持）：

| 角色 | 用户名 | 默认密码 |
|------|--------|---------|
| 管理员 | admin | admin123 |
| 教师 | teacher | teacher123 |
| 学生 | student | student123 |

## 启动命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（热更新，端口 5173） |
| `npm run build` | 生产构建，输出至 `dist/` |
| `npm run preview` | 预览生产构建产物 |

## 目录结构说明

```
frontend/
├── package.json              # 依赖与脚本
├── vite.config.js            # Vite 构建配置 + API 代理
├── index.html                # HTML 入口
├── .gitignore
└── src/
    ├── main.jsx              # 应用入口（Router + AuthProvider + ConfigProvider）
    ├── App.jsx               # 根组件（useRoutes 渲染）
    ├── api/                  # API 调用封装
    │   ├── request.js        # Axios 实例（baseURL + 拦截器 + token）
    │   ├── auth.js           # 认证模块 API
    │   ├── user.js           # 用户管理 API
    │   ├── question.js       # 题库管理 API
    │   ├── paper.js          # 试卷管理 API
    │   ├── exam.js           # 考试/答题/阅卷 API
    │   └── score.js          # 成绩统计/学生成绩 API
    ├── components/           # 通用组件
    │   ├── Layout/           # 主布局（侧边栏 + 头部 + 内容区）
    │   └── common/           # 通用组件（PageCard 卡片 / FormModal 表单弹窗）
    ├── pages/                # 页面组件（按角色组织）
    │   ├── Login/            # 登录页
    │   ├── ChangePassword/   # 修改密码页（公共）
    │   ├── admin/            # 管理员页面
    │   │   ├── Dashboard/    # 系统概览（数据统计卡片）
    │   │   └── UserManage/   # 用户管理（CRUD + 批量导入）
    │   ├── teacher/          # 教师页面
    │   │   ├── QuestionBank/ # 题库管理（题目 CRUD + 四种题型）
    │   │   ├── PaperManage/  # 试卷管理（手动/随机组卷）
    │   │   ├── ExamManage/   # 考试管理（发布 + 监控 + 延时）
    │   │   ├── Marking/      # 阅卷管理（自动阅卷 + 人工复核）
    │   │   └── ScoreStat/    # 成绩统计（分布 + 班级对比 + 知识点）
    │   └── student/          # 学生页面
    │       ├── ExamList/     # 考试列表（卡片式）
    │       ├── TakeExam/     # 在线答题（倒计时 + 答题卡 + 防作弊）
    │       └── MyScore/      # 我的成绩（成绩列表 + 考试记录）
    ├── store/                # 状态管理
    │   └── auth.js           # 认证状态（React Context）
    ├── router/               # 路由配置 + 权限守卫
    │   └── index.jsx         # 路由表 + PrivateRoute + RoleRoute
    └── utils/                # 工具函数
        └── index.js          # storage/格式化/枚举映射/防抖/下载
```

## 页面说明

### 公共页面
- **登录页** (`/login`)：用户名密码登录，表单校验，登录成功按角色自动跳转首页。
- **修改密码** (`/change-password`)：修改个人登录密码。

### 管理员页面
- **系统概览** (`/admin/dashboard`)：以卡片展示教师数、学生数、题目数、考试数等关键统计。
- **用户管理** (`/admin/users`)：用户表格 CRUD，支持按角色/姓名筛选、Excel 批量导入、重置密码、逻辑删除。

### 教师页面
- **题库管理** (`/teacher/questions`)：题库列表 + 题目列表，支持单选/多选/判断/填空四种题型的新增/编辑/删除，按题型/难度/知识点/关键字筛选，批量导入。
- **试卷管理** (`/teacher/papers`)：试卷列表，手动组卷（逐题挑选配分值）、随机组卷（按题型/数量/难度/知识点规则抽题）、试卷预览、删除。
- **考试管理** (`/teacher/exams`)：发布考试（选择试卷/班级/起止时间/时长/防作弊参数），实时监控（在线/已交卷/总人数），强制交卷，延长考试时间。
- **阅卷管理** (`/teacher/marking`)：触发自动阅卷，填空题人工复核改分，发布成绩。
- **成绩统计** (`/teacher/scores`)：成绩列表、分数段分布、平均/最高/最低/及格率、班级对比分析、知识点掌握分析、成绩导出 Excel。

### 学生页面
- **考试列表** (`/student/exams`)：卡片式展示可参加的考试，进行中的考试可进入答题。
- **在线答题** (`/student/take-exam/:examId`)：题目展示（四种题型）、倒计时、答题卡导航、实时暂存、手动/自动交卷、防作弊（禁复制/右键、切屏检测上报、超阈值强制交卷、断点续考）。
- **我的成绩** (`/student/my-scores`)：成绩列表（得分与排名）、成绩详情（逐题对错）、考试记录、答卷回顾（标准答案对照）。

## 权限守卫

- `PrivateRoute`：未登录用户重定向至 `/login`。
- `RoleRoute`：角色不匹配时重定向至该角色默认首页。
- 路由按 `/admin`、`/teacher`、`/student` 分区，各分区独立角色守卫。

## API 调用封装

- `src/api/request.js`：Axios 实例，baseURL 为 `/api`，请求拦截器自动注入 `Authorization: Bearer {token}`，响应拦截器统一处理业务码（401 跳登录、错误提示）。
- 各模块 API（auth/user/question/paper/exam/score）按 OpenAPI 契约封装，严格对齐后端接口路径与参数。

## 技术要点

- **断点续考**：进入考试时恢复已答题目与剩余时间。
- **防作弊**：答题页禁用复制/剪切/右键菜单，监听 `visibilitychange` 切屏事件并上报，超阈值强制交卷。
- **响应式布局**：Ant Design Grid 栅格 + Sider 响应式折叠，适配不同屏幕。
- **统一响应处理**：后端统一返回 `{ code, message, data }`，前端拦截器统一解包与错误提示。