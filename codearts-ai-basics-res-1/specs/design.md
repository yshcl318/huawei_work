# 南京 3 天劳动节旅行攻略应用 - 技术设计文档

# 一、需求与存量功能关系分析

## 1.1 需求功能与存量功能对比

本项目为全新项目，工作区 `src/` 目录为空（仅含 `LOCAL_MATERIALS.md` 素材说明），无任何存量业务代码。因此所有需求功能均为新增，下表按"已实现 / 需扩展 / 需新增"三档归类。

### 1.1.1 已实现功能

| 需求功能 | 存量功能 | 代码位置 | 匹配度 |
|---------|---------|---------|--------|
| 无 | 无（项目为空目录，无存量业务代码） | — | — |

### 1.1.2 需要扩展的功能

| 需求功能 | 存量功能 | 差异说明 | 扩展方向 |
|---------|---------|---------|---------|
| 无 | 无 | — | — |

### 1.1.3 需要新增的功能或接口

按业务模块分组，每组列出具体功能点、输入/输出、核心逻辑及模块依赖关系。

#### 模块 A：Web 服务模块（`app.py`）
| 功能点 | 输入 | 输出 | 核心逻辑 | 依赖 |
|--------|------|------|---------|------|
| 静态 HTTP 服务 | 端口（默认 8000） | `index.html` 内容 | 基于 `http.server.BaseHTTPRequestHandler`，对 `GET /` 返回 HTML，其他路径返回 404 | Python 标准库 |
| 自动打开浏览器 | 服务地址 | 无 | `webbrowser.open(url)` 在新线程中延迟调用，确保服务已就绪 | `webbrowser`、`threading` |
| 内嵌数据提供 | 无 | 景点/天气/路线数据结构 | 以 Python 字典/列表常量形式内嵌于脚本 | 无 |

#### 模块 B：页面渲染模块（`index.html`）
| 功能点 | 输入 | 输出 | 核心逻辑 | 依赖 |
|--------|------|------|---------|------|
| 天气卡片 | 3 天天气数据 | 3 列卡片 DOM | 静态 HTML 写死 3 天数据，含日期/天气/温度/风力/小贴士 | 传统 CSS |
| 行程卡片 | 9 景点 + 6 路段 | 3 天分组卡片 | 每天一节，含 3 景点卡片 + 景点间打车信息 | 传统 CSS |
| 地图 iframe | 高德地图 URL | `<iframe>` | 直接嵌入构建期生成的高德自定义地图 URL | 无 JS 地图 SDK |
| 景点图片卡片 | 景点图片 URL + 名称 | 图片卡片 | `<img>` + 标题/简介/地址叠加 | 传统 CSS |

#### 模块 C：地图 URL 生成模块（构建期，一次性）
| 功能点 | 输入 | 输出 | 核心逻辑 | 依赖 |
|--------|------|------|---------|------|
| 获取景点 poiId | 景点名称 | poiId | 调用 `maps_text_search` 按名称搜索取首个结果 poiId | 高德 MCP |
| 生成自定义地图 URL | orgName + 3 条 lineList | 高德地图 URI | 调用 `maps_schema_personal_map`，3 条 lineList 分别对应 D1/D2/D3，每条含 3 个 pointInfo | 高德 MCP |

## 1.2 存量功能详细分析

项目当前为空目录，不存在存量业务代码可供复用或约束分析。工作区现有文件仅为工程脚手架性质：

- `README.md`：描述本项目为"智能行程规划 MCP 实践"案例，指明通过 MCP 集成高德地图，与本次需求技术方向一致（确认高德 MCP 为既定技术选型，非新引入依赖）。
- `src/LOCAL_MATERIALS.md`：本地素材说明文件，不含可执行代码。
- `.codeartsdoer/mcp/amap/`：高德地图 MCP 配置目录（环境脚手架），运行期由平台注入，无需本次设计实现。

**结论**：本次设计为纯增量设计，无存量功能约束、无兼容性负担、无技术债。可直接按需求规格从零构建 `app.py` 与 `index.html` 两个交付文件。
# 二、增量设计方案

## 2.1 实现模型

### 2.1.1 上下文视图

本应用为单机本地 Web 应用，运行期仅浏览器与本地 Python 服务交互；地图 URL 在构建期（开发阶段）通过高德 MCP 一次性生成并固化为常量，运行期不再调用任何外部服务。

```plantuml
@startuml context
skinparam componentStyle rectangle
left to right direction

actor "用户/浏览器" as User

node "本地主机" {
  component "Python http.server\n(端口 8000)" as Server
  component "index.html\n(静态页面)" as Page
}

cloud "高德地图 MCP\n(仅构建期)" as AmapMCP

User --> Server : HTTP GET / (1次)
Server --> Page : 读取并返回 HTML
Page ..> AmapMCP : iframe 嵌入\n(构建期已生成的地图URL, 运行期无调用)
@enduml
```

**交互说明**：
- 运行期：浏览器 → `http://127.0.0.1:8000/` 单次请求获取 `index.html`，之后纯前端渲染，无后续后端调用。
- 构建期（一次性，非运行期）：通过 `maps_text_search` 补全 poiId → `maps_schema_personal_map` 生成地图 URI → 将 URI 硬编码进 `index.html` 的 `<iframe src>`。
- 中间件：无数据库、无缓存、无消息队列。

### 2.1.2 服务/组件总体架构

```plantuml
@startuml architecture
skinparam componentStyle rectangle
skinparam packageStyle frame

package "app.py (Python 标准库)" {
  component "HttpServerHandler\n(BaseHTTPRequestHandler)" as Handler
  component "AppData\n(内嵌数据常量)" as Data
  component "BrowserLauncher\n(webbrowser+threading)" as Launcher
  component "main()\n入口编排" as Main
}

package "index.html (单页)" {
  component "HeaderView\n(标题+日期)" as Header
  component "WeatherCard x3\n(天气+小贴士)" as Weather
  component "ItinerarySection x3\n(每天3景点+打车段)" as Itinerary
  component "MapFrame\n(iframe 高德地图)" as MapFrame
  component "SpotImageCard x9\n(景点图片卡片)" as SpotImg
  component "Stylesheet\n(传统CSS 内联)" as CSS
}

Main --> Handler : 注册并启动服务
Main --> Launcher : 延迟打开浏览器
Handler --> Data : 读取 index.html 路径
Handler --> Page : 返回内容

package "index.html" as Page
Page ..> Header
Page ..> Weather
Page ..> Itinerary
Page ..> MapFrame
Page ..> SpotImg
Page ..> CSS

@enduml
```

**模块职责与配置**：
| 组件 | 职责 | 关键配置/取值 |
|------|------|--------------|
| `HttpServerHandler` | 处理 `GET /` 返回 HTML，其余 404 | `HOST=127.0.0.1`，`PORT=8000` |
| `AppData` | 内嵌景点/天气/路线数据 | Python 字典常量（仅用于生成 HTML 时引用，本设计采用 HTML 直接写死数据，AppData 作为可选数据源） |
| `BrowserLauncher` | 服务就绪后自动打开浏览器 | `threading.Timer(0.5s)` 延迟，避免连接未就绪 |
| `WeatherCard` | 展示单日天气+小贴士 | 3 列响应式 grid |
| `ItinerarySection` | 展示单天 3 景点 + 2 段打车信息 | 景点卡片纵向排列，段间插入打车条 |
| `MapFrame` | 嵌入高德自定义地图 | `<iframe>` 全宽，高度 500px |
| `SpotImageCard` | 景点图片+名称+简介+地址 | 卡片式，图片顶部 |
| `Stylesheet` | 内联传统 CSS | 主色 `#95ec69`，圆角 `8px`，卡片阴影 |

### 2.1.3 实现设计文档

本应用无状态流转、无事务、无二次开发扩展点，核心逻辑为"启动服务→打开浏览器→静态渲染"线性流程。以下活动图描述启动与运行流程分支：

```plantuml
@startuml flow
start
:app.py main() 入口;
:读取同目录 index.html 路径;
:创建 HTTPServer(127.0.0.1:8000);
:启动 threading.Timer(0.5s, webbrowser.open);
:server.serve_forever() 阻塞监听;

fork
  :浏览器请求 GET /;
  :Handler 返回 index.html (200);
  :浏览器渲染\n天气卡片/行程卡片/地图iframe/图片卡片;
fork again
  :Timer 触发 webbrowser.open(url);
end fork

:用户 Ctrl+C;
:KeyboardInterrupt 捕获;
:server.shutdown() 优雅退出;
stop
@enduml
```

**分支与策略**：
- **端口占用分支**：若 8000 被占用，`HTTPServer` 构造抛 `OSError`，捕获后自动递增端口重试（8001→8002…，最多 5 次），仍失败则打印提示退出。
- **浏览器打开失败分支**：`webbrowser.open` 返回 False 时仅打印 URL 供手动访问，不中断服务。
- **HTML 文件缺失分支**：启动前校验 `index.html` 存在，缺失则直接报错退出，不启动服务。

## 2.2 接口设计

### 2.2.1 总体设计

本应用接口极简，分为运行期 HTTP 接口与构建期 MCP 调用契约两类。无接口继承体系，无版本管理（单机一次性应用）。

| 接口分类 | 接口名 | 方向 | 稳定性 |
|---------|--------|------|--------|
| 运行期 HTTP | `GET /` | 浏览器→Python 服务 | 稳定 |
| 构建期 MCP | `maps_text_search` | 设计/实现期→高德 | 一次性 |
| 构建期 MCP | `maps_schema_personal_map` | 设计/实现期→高德 | 一次性 |

**接口变更策略**：单机本地应用，无外部消费者，无需版本化。数据变更通过修改 `app.py`/`index.html` 源码实现。

### 2.2.2 接口清单

#### 接口 1：HTTP `GET /`

**接口签名**：
```
GET / HTTP/1.1
Host: 127.0.0.1:8000
```

**业务说明**：返回旅行攻略单页 HTML，浏览器渲染全部天气、行程、地图、图片内容。

**前置条件**：`index.html` 存在于 `app.py` 同目录；端口 8000 可绑定。

**后置条件**：响应 `Content-Type: text/html; charset=utf-8`，状态码 200，Body 为 `index.html` 全文。

**异常映射**：
| 异常 | HTTP 状态码 | 处理 |
|------|-----------|------|
| 路径非 `/` | 404 | 返回 "Not Found" |
| HTML 文件读取失败 | 500 | 返回 "Internal Server Error" |

**调用示例**：
```python
# 浏览器侧
# 访问 http://127.0.0.1:8000/ 即可
```

#### 接口 2：`maps_schema_personal_map`（构建期调用契约）

**接口签名**：
```
maps_schema_personal_map(orgName: str, lineList: list[Line]) -> str(高德地图URI)
Line = {title: str, pointInfoList: list[Point]}
Point = {name: str, lon: float, lat: float, poiId: str}
```

**业务说明**：将 3 天行程按天组织为 3 条 `lineList`，每条含当天 3 个景点的坐标与 poiId，返回高德自定义个人地图 URI，嵌入 `index.html` 的 `<iframe src>`。

**前置条件**：每个景点的 `poiId` 已通过 `maps_text_search`（按景点名称搜索取首个结果）补全；`lon/lat` 采用需求规格已获取的坐标值。

**后置条件**：返回的 URI 写入 `index.html` 地图 iframe 的 `src` 属性，运行期不再调用。

**异常映射**：
| 异常 | 处理策略 |
|------|---------|
| poiId 搜索无结果 | 用景点名称字符串作为 poiId 占位（工具要求 string 非空），并记录告警 |
| 地图 URI 生成失败 | iframe 显示降级提示"地图加载失败，请稍后重试"，不阻断页面其余部分 |

**调用示例（构建期参数构造）**：
```python
# lineList 构造示意（非运行期代码，仅说明数据组织）
lineList = [
    {"title": "Day1 钟山风景区", "pointInfoList": [
        {"name": "中山陵", "lon": 118.852269, "lat": 32.053448, "poiId": "<D1_poi_1>"},
        {"name": "明孝陵", "lon": 118.836139, "lat": 32.049361, "poiId": "<D1_poi_2>"},
        {"name": "灵谷寺", "lon": 118.867693, "lat": 32.055286, "poiId": "<D1_poi_3>"},
    ]},
    # Day2、Day3 同构
]
# orgName = "南京3天劳动节旅行攻略"
```

## 2.3 数据模型

### 2.3.1 设计目标

- **业务场景**：支持 3 天 × 3 景点 = 9 景点展示、3 天天气展示、6 段打车路线展示、1 张高德自定义地图嵌入。
- **性能/容量**：数据量极小（9 景点 + 3 天 + 6 路段），全部内嵌源码，无存储层，首屏即全量渲染。
- **扩展性**：数据以结构化常量组织，新增景点/天数仅需追加数据项与对应 HTML 片段。
- **兼容策略**：无存量数据，无兼容负担。数据字段与高德 `maps_schema_personal_map` 入参（`name/lon/lat/poiId`）对齐，避免转换损耗。

### 2.3.2 模型实现

数据以 Python 内嵌常量（`app.py`）与 HTML 静态片段（`index.html`）两种载体存在，领域模型一致。以下类图描述核心领域对象及其关系：

```plantuml
@startuml datamodel
skinparam classAttributeIconSize 0

class Spot {
  name: str
  lon: float
  lat: float
  region: str
  day: int
  image_url: str
  intro: str
  address: str
  poiId: str
}

class Weather {
  date: str
  condition: str
  temp_high: int
  temp_low: int
  wind: str
  tips: str
}

class Route {
  day: int
  from_spot: str
  to_spot: str
  distance_km: float
  duration_min: int
}

class DayItinerary {
  day: int
  date: str
  title: str
}

class MapLine {
  title: str
  points: list<Spot>
}

class MapConfig {
  org_name: str
  line_list: list<MapLine>
}

DayItinerary "1" o-- "3" Spot : contains
DayItinerary "1" o-- "2" Route : between spots
MapLine "1" *-- "3" Spot : references
MapConfig "1" *-- "3" MapLine : per day

note right of Spot
  lon/lat/poiId 对齐
  maps_schema_personal_map 入参
end note

note bottom of Weather
  tips 由 condition 派生
  (穿衣/出行建议)
end note

@enduml
```

**对象关系与策略**：
| 对象 | 关系 | 创建/销毁策略 | 持久化策略 |
|------|------|-------------|-----------|
| `Spot` | 被 `DayItinerary` 聚合（3 个/天） | 源码常量，应用生命周期内不变 | 无持久化，内嵌源码 |
| `Weather` | 独立，3 个实例 | 源码常量 | 无持久化 |
| `Route` | 被 `DayItinerary` 聚合（2 段/天） | 源码常量 | 无持久化 |
| `DayItinerary` | 聚合 Spot + Route | 源码常量 | 无持久化 |
| `MapConfig` | 组合 3 条 `MapLine`，每条引用 3 Spot | 构建期一次性生成 URI 后固化为 iframe src | URI 字符串内嵌 HTML |

**数据与高德地图参数对齐说明**：
- `Spot.lon`/`Spot.lat` 直接映射 `maps_schema_personal_map` 的 `Point.lon`/`Point.lat`。
- `Spot.poiId` 需在构建期通过 `maps_text_search` 补全（需求规格仅提供坐标，未提供 poiId）。
- `MapConfig.org_name` = `"南京3天劳动节旅行攻略"`。
- `MapLine.title` = `"Day1 钟山风景区"` / `"Day2 市中心"` / `"Day3 城南"`，对应 3 天区域主题。

**页面布局与数据映射**：
- **顶部 Header**：应用标题 + "2026-05-01 ~ 2026-05-03"。
- **天气区**：3 列响应式 grid，每列渲染一个 `Weather`（日期/天气/温度/风力/小贴士）。
- **行程区**：3 个 `DayItinerary` 纵向堆叠；每个 section 内 3 个 `Spot` 卡片纵向排列，相邻卡片间插入 `Route` 打车信息条（距离 km + 时长 分钟）。
- **地图区**：全宽 `<iframe>`，`src` = `MapConfig` 生成的 URI，高度 500px。
- **景点图片卡片**：合并于行程卡片内，每张 `Spot` 卡片顶部为 `image_url` 图片，下方叠加名称/简介/地址。
- **配色**：主色 `#95ec69`（绿色系，旅行清新感），卡片白底 `#ffffff`，页面背景浅灰 `#f5f7fa`，圆角 `8px`，卡片阴影 `0 2px 8px rgba(0,0,0,0.08)`。

**文件结构与实现细节**：
```
src/
├── app.py          # Python web 服务：HttpServerHandler + BrowserLauncher + main()
└── index.html      # 攻略单页：内联 CSS + 天气/行程/地图/图片卡片 + iframe
```
- `app.py` 通过 `os.path` 定位同目录 `index.html`，启动前校验存在性。
- `index.html` 数据直接写死（静态），`app.py` 仅负责 HTTP 托管与自动打开浏览器，不做模板渲染（零依赖约束下最简方案）。
- 运行方式：`python src/app.py`，服务启动 0.5s 后自动打开 `http://127.0.0.1:8000/`。
- 地图 URI 在实现阶段通过高德 MCP 生成后，写入 `index.html` 的 `<iframe src="...">`，运行期无任何外部调用。
