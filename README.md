# 星枢口岸智能调度支撑平台（个人演示项目）

> 参照口岸物流调度业务完整复刻的**全栈演示项目**：Vue3 管理端 + 数据大屏 + Cesium 数字孪生 + Express API + MySQL 种子数据。
> 所有业务名称（云岭省、星门港 XSMG 等 8 口岸、卡口编码、地图 GeoJSON）均为**程序化虚构**，不含任何真实口岸、企业或涉密信息，可放心用于个人展示。

![技术栈](https://img.shields.io/badge/Vue%203.3-antd--vue%203.2-blue) ![backend](https://img.shields.io/badge/Express%204-mysql2-green)

## 界面预览

**登录 / 首页指挥大屏**

| 登录页（SM2 国密 + 演示账号快选 + 模拟 SSO） | 首页指挥大屏（卫星影像 + 8 口岸标注 + 数据活性引擎） |
| -------------------------------------------- | ---------------------------------------------------- |
| ![登录页](docs/screenshots/login.png)        | ![首页指挥大屏](docs/screenshots/dashboard1.png)     |

| 地图全屏 + 车辆轨迹回放（G8511 实时轨迹）              | 通关时效明细弹窗（车辆级分环节时长）             |
| ------------------------------------------------------ | ------------------------------------------------ |
| ![地图全屏与轨迹回放](docs/screenshots/dashboard2.png) | ![通关时效明细](docs/screenshots/dashboard3.png) |

| 中英双语切换（vue-i18n）                  |     |
| ----------------------------------------- | --- |
| ![英文界面](docs/screenshots/english.png) |     |

**国门大屏（主通道 Three.js GLB + 副通道 Cesium 数字孪生）**

| 大屏全景（GLB 街区 + 业务点位标注 + 四调度入口） | 街道巡检模式（第一人称巡航 + 点位弹出）    |
| ------------------------------------------------ | ------------------------------------------ |
| ![国门大屏全景](docs/screenshots/gateway1.png)   | ![街道巡检](docs/screenshots/gateway2.png) |

| 模型可切换（5 款 GLB · 天气特效）          | 副通道 Cesium 数字孪生（卫星影像 + 设备落位） |
| ------------------------------------------ | --------------------------------------------- |
| ![模型切换](docs/screenshots/gateway3.png) | ![副通道孪生](docs/screenshots/gateway4.png)  |

| 副通道孪生另一视角（点击模型看数据）         | AI 智能趋势分析（模板拼句 + 语音播报）        |
| -------------------------------------------- | --------------------------------------------- |
| ![副通道视角](docs/screenshots/gateway5.png) | ![AI 趋势分析](docs/screenshots/gateway6.png) |

| 调度任务下发                               | 发送短信提醒                                |
| ------------------------------------------ | ------------------------------------------- |
| ![任务下发](docs/screenshots/gateway9.png) | ![短信提醒](docs/screenshots/gateway10.png) |

| 发起视频调度（模拟会议）                    | 一键通知 / 通关优化建议                     |
| ------------------------------------------- | ------------------------------------------- |
| ![视频调度](docs/screenshots/gateway11.png) | ![一键通知](docs/screenshots/gateway12.png) |

**数字孪生场景编辑器（Cesium 所见即所得）**

| 编辑器全景（模型库放置 · 已放置列表 · 场景设置） | 选中模型（金环高亮 · 锁定地图交互 · 旋转/缩放滑条） |
| ------------------------------------------------ | --------------------------------------------------- |
| ![编辑器全景](docs/screenshots/twin-editor.jpg)  | ![选中调整](docs/screenshots/gateway7.png)          |

| 落位全景（恢复视角一键回中心）             |     |
| ------------------------------------------ | --- |
| ![落位全景](docs/screenshots/gateway8.png) |     |

**通关分析四屏**

| 预警分析（四模式切换）                         | 拥堵预警调度（策略下发）                      |
| ---------------------------------------------- | --------------------------------------------- |
| ![预警分析](docs/screenshots/earlyWarning.png) | ![拥堵预警调度](docs/screenshots/dispath.png) |

| 通关环节分析（智慧 / 传统对比）                   | 全区运行情况（分时段车流热力矩阵）            |
| ------------------------------------------------- | --------------------------------------------- |
| ![通关环节分析](docs/screenshots/runSchedule.png) | ![全区运行情况](docs/screenshots/analyse.png) |

**数据趋势**

| 货运高峰趋势（6 图组）                        | 商品淡旺季（季度 Top10）                     |
| --------------------------------------------- | -------------------------------------------- |
| ![货运高峰趋势](docs/screenshots/freight.png) | ![商品淡旺季](docs/screenshots/products.png) |

**调度指挥**

| 调度指挥会议（宫格 / 波形 / 聊天机器人）              | 视频监控（口岸→摄像头树 + 画面墙）           |
| ----------------------------------------------------- | -------------------------------------------- |
| ![调度指挥会议](docs/screenshots/dispatchCommand.png) | ![视频监控](docs/screenshots/videomange.png) |

| 设备看板（3D 地图柱高随设备数变化）                |     |
| -------------------------------------------------- | --- |
| ![设备看板](docs/screenshots/equipmentSignage.png) |     |

**预警监测 / 排班管理**

| 监测预警配置（指标规则编辑器）                       | 排班计划（日历 + 批量排班）                       |
| ---------------------------------------------------- | ------------------------------------------------- |
| ![监测预警配置](docs/screenshots/warningSetting.png) | ![排班计划](docs/screenshots/scheduingManage.png) |

| 排班审核（提审-审核闭环）                        |     |
| ------------------------------------------------ | --- |
| ![排班审核](docs/screenshots/scheduingCheck.png) |     |

**智慧地图（OpenLayers 五大功能页）**

| 口岸总览（三底图 + 8 口岸 + G8511 走廊） | 车辆聚合（缩放自动分 / 合）             |
| ---------------------------------------- | --------------------------------------- |
| ![口岸总览](docs/screenshots/demo.png)   | ![车辆聚合](docs/screenshots/demo2.png) |

| 车流热力图（沿线车流密度）                | 绘制测量（测距 / 测面 · geodesic）      |
| ----------------------------------------- | --------------------------------------- |
| ![车流热力图](docs/screenshots/demo3.png) | ![绘制测量](docs/screenshots/demo4.png) |

| 电子围栏（绘制入库 + 启停管理）         |     |
| --------------------------------------- | --- |
| ![电子围栏](docs/screenshots/demo5.png) |     |

**在途监管 / 全景巡检 / 消息中心**

| 在途监管（走廊 + 沿线视频 + 预警围栏）    | 全景巡检（Three.js 自研查看器）        |
| ----------------------------------------- | -------------------------------------- |
| ![在途监管](docs/screenshots/monitor.png) | ![全景巡检](docs/screenshots/tour.png) |

| 全景巡检 · 场景切换                         | 消息中心（已读/未读，任务下发实时接入）   |
| ------------------------------------------- | ----------------------------------------- |
| ![全景场景切换](docs/screenshots/tour2.png) | ![消息中心](docs/screenshots/message.png) |

**低代码平台**

| 表单设计器（11 种字段拖拽 + 属性面板）        | 大屏设计器（14 种部件拖拽/缩放）              |
| --------------------------------------------- | --------------------------------------------- |
| ![表单设计器](docs/screenshots/designer1.png) | ![大屏设计器](docs/screenshots/designer2.png) |

| 表单/大屏双渲染器（已发布作品即所见）     |     |
| ----------------------------------------- | --- |
| ![渲染器](docs/screenshots/designer3.png) |     |

**系统管理**

| 用户管理（按钮级权限点）               | 角色管理（菜单授权树）                     |
| -------------------------------------- | ------------------------------------------ |
| ![用户管理](docs/screenshots/user.jpg) | ![角色管理](docs/screenshots/rolelist.png) |

| 字典管理（组/值二级维护，全站下拉联动） | 操作日志（写操作自动落库）                    |
| --------------------------------------- | --------------------------------------------- |
| ![字典管理](docs/screenshots/dict.jpg)  | ![操作日志](docs/screenshots/operate-log.jpg) |

## 功能全景（演示版：约 30 个页面/大屏，按技术亮点裁剪）

- **登录鉴权**：SM2 国密加密 + 图形验证码 + JWT + 模拟统一门户 SSO；登录页演示账号一键填充
- **首页指挥大屏** `/voucher/manage`：**卫星影像双底图**（`VITE_MAP_PROVIDER` 配置切换：`google` 国际部署 / `tianditu` 国内演示；中心昆明市，8 口岸脉冲标注、点击进入国门大屏）、通关统计三模块、申报通关滚动表、**数据活性引擎**（30 秒轮询数字真实变化）、**演示导览浮层**（动线一键直达）
- **国门大屏** `/voucher/gateway`：主通道 **Three.js GLB 三维模型**（5 个模型可切换 + OrbitControls 交互 + **业务点位标注**，点击弹出指标明细）+ **副通道 Cesium 数字孪生**（天地图卫星影像 + GLB 设备按经纬度落位，配置驱动）+ AI 趋势分析（打字机 + 语音播报）、任务/短信/视频/一键通知四调度弹窗闭环
- **数字孪生场景编辑器** `/twin/editor`：Cesium 所见即所得——模型库点击放置、**选中即锁相机**（拖拽只动模型，不与地图打架）、点击空白/按钮取消选中、恢复视角一键回中心、放置模型名称自动同步模型库最新命名
- **消息中心**：顶栏铃铛弹窗（消息通知 + 今日预警双页签），已读/未读状态、单条/全部已读；**国门大屏「任务下发」「一键通知」与发送报告回执实时进消息列表**，角标即未读数
- **AI 助手**：全局可拖拽悬浮机器人——窗口左右 20% 区域松手自动吸附屏幕边缘，位置持久化；面板含通关时效分析、车流态势预测、设备健康体检、预警态势汇总四个入口与对话输入框，**规划对接基于本地知识库训练的私有化大模型**（交互层已就绪，分析能力待对接）
- **通关分析四屏**：预警分析（四模式切换）、拥堵预警调度（策略下发）、通关环节分析（智慧/传统对比）、全区运行（分时段车流热力矩阵）
- **数据趋势**：货运高峰趋势（6 图组）、商品淡旺季（季度 Top10）
- **调度指挥**：**视频监控页**（口岸→摄像头两级树 + 拉流状态管理；画面墙默认渲染前两路已接入流、点击口岸整墙切换、单/四/九画面布局）、模拟视频会议（宫格/波形/聊天机器人）、设备看板（地图下钻）
- **预警监测**：监测预警配置——指标规则编辑器（条件/表达式/阈值/文案模板/试运行）
- **排班闭环**：日历排班 + 批量排班 + 提审 + 排班审核，完整审核流
- **低代码平台**：表单设计器（11 种字段拖拽编排 + 属性面板 + Schema JSON 预览）+ 大屏设计器（14 种部件自由拖拽/缩放，cropperjs 裁剪、ECharts 图表、CameraSim 视频流、时钟）+ 表单/大屏双渲染器（配置即所见，提交数据入库）
- **智慧地图**：OpenLayers 技术栈演示——三底图切换（OSM/天地图矢量/影像）、8 口岸矢量标注 + 点击弹窗、G8511 运输走廊、在途车辆聚合、车流热力图、绘制测距/测面（geodesic）、列表定位飞行动画、**电子围栏**（绘制黄色预警区域入库 + 启停管理，作为在途监管预警围栏数据源）
- **全景巡检**：Three.js 自研全景查看器（krpano 替代实现）——等距柱状全景 + 热点场景切换（过场淡入）+ 拖动环视 + 滚轮缩放，CC0 全景素材
- **在途监管**：G8511 昆磨运输走廊卫星影像线路 + 8 沿线摄像头点位，点击弹出视频流播放器（全屏/退出全屏）+ **预警电子围栏**（读取智慧地图绘制的启用围栏，低透明度黄色区域渲染 + 图例计数）
- **系统管理**：用户管理（按钮级权限点）、**角色管理**（CRUD + 菜单授权树，自动补父级）、**字典管理**（组/值二级维护，保存即刷新全站下拉）、**操作日志**（中间件自动记录全部写操作：人/模块/动作/IP/耗时）

## 快速启动

> 📦 **部署到云服务器（Ubuntu）**：覆盖 Nginx / MySQL / pm2 / 外网访问。

**一键启动（推荐）**：依赖安装完成后，双击根目录 `start-all.bat` —— 自动拉起 MySQL（未运行时）、后端 :8788、前端 :3008 三个窗口，浏览器打开 `http://localhost:3008` 即可。首次使用需先完成下方第 1、2 步（MySQL 初始化 + 建库）。

### 0. 环境要求

- Node.js ≥ 18（开发使用 v24）
- MySQL ≥ 8.0（或使用项目自带免安装版，见下）

### 0.5 环境配置（两端 env 模板）

```bat
cd frontend && copy env.example .env   # 填 VITE_TIANDITU_KEY 天地图密钥等
cd backend && copy env.example .env    # 填 DB_PASSWORD / JWT_SECRET 等
```

| 配置项                    | 文件          | 说明                                                                                                                                                           |
| ------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_MAP_PROVIDER`       | frontend/.env | 卫星底图引擎:`google`(国际部署,默认)/ `tianditu`(国内演示)                                                                                                     |
| `VITE_MAP_CENTER_LNG/LAT` | frontend/.env | 默认视野中心点(默认昆明市)                                                                                                                                     |
| `VITE_MAP_ZOOM`           | frontend/.env | 默认缩放层级(默认 6,全省视野可见 8 口岸)                                                                                                                       |
| `VITE_GOOGLE_MAP_KEY`     | frontend/.env | Google Maps 密钥(provider=google 时使用)                                                                                                                       |
| `VITE_TIANDITU_KEY`       | frontend/.env | 天地图密钥(provider=tianditu 时使用)                                                                                                                           |
| `VITE_PROXY_TARGET`       | frontend/.env | 后端接口地址，开发代理 `/api` 指向它（默认 8788）                                                                                                              |
| `VITE_PORT`               | frontend/.env | 前端开发端口（默认 3008）                                                                                                                                      |
| `VITE_WATERMARK_*`        | frontend/.env | 全站演示水印：`ENABLED` 开关(默认开) / `TEXT` 文案(默认"演示项目 · 仅限演示使用",多行用 `\|` 分隔) / `FONT_SIZE`、`OPACITY`、`ROTATE`、`COLOR`、`GAP_X/Y` 样式 |
| `PORT` / `DEMO_LIVE`      | backend/.env  | 后端端口（两端一致）/ 数据活性引擎开关                                                                                                                         |
| `DB_*`                    | backend/.env  | MySQL 连接（免安装版默认 root 空密码）                                                                                                                         |
| `JWT_SECRET`              | backend/.env  | JWT 签名密钥（生产环境换强随机串）                                                                                                                             |

## 迁移到新电脑

整目录拷贝时：**带上 `tools/mysql/`（含已建库的 `data/`）、两端 `.env`、`sql/03_data.sql`；不带两端 `node_modules/`**（到新机器重装）。新电脑只需安装 Node.js ≥ 18（MySQL 用自带免安装版）。

```bat
cd frontend && pnpm install      :: 或 npm install
cd backend  && npm install
start-all.bat                    :: 一键启动三件套
:: 浏览器打开 http://localhost:3008（admin / admin123）
```

- 拷贝了 `tools/mysql/data`：数据库已就绪，跳过建库步骤
- 未拷贝或改用本机 MySQL：`copy env.example .env` 填好连接信息后，在 backend 执行 `npm run reset`（先停后端）
- 地图密钥随 `.env` 迁移；丢失时按「0.5 环境配置」重新填写

### 1. 数据库

**方式 A：使用自带 MySQL（推荐，零安装）**

项目 `tools/downloads/` 已附 MySQL 8.0.28 免安装包（如无，从阿里云镜像下载）：

```bash
cd tools/downloads
curl -o mysql-8.0.28-winx64.zip https://mirrors.aliyun.com/mysql/MySQL-8.0/mysql-8.0.28-winx64.zip
cd ../mysql
/c/Windows/System32/tar.exe -xf ../downloads/mysql-8.0.28-winx64.zip   # 解压到 tools/mysql/
```

初始化并启动（仅监听本机，root 空密码）：

```bat
:: 双击运行，或命令行执行
tools\mysql\start-mysql.bat
```

**方式 B：使用已有 MySQL**

确保 root 可本机登录，或修改 `backend/scripts/reset.mjs` 的连接参数（支持 `--host/--user/--password` 命令行参数）。

### 2. 建库 + 导入种子数据（约 15 万行，1-3 分钟）

```bash
cd backend
npm install
npm run seed    # 生成 03_data.sql（mulberry32 固定种子，确定性可复现）
npm run reset   # 执行 01_schema.sql → 02_base.sql → 03_data.sql
npm test        # Node 原生 test runner：SM2 加解密闭环 / 口令哈希一致性
```

前端：

```bash
cd frontend
pnpm install    # 或 npm install
npm test        # vitest：菜单树打平 / 路由权限匹配（含正则元字符转义）
npm run dev
```

> ⚠ 重建前请先停止后端：数据活性引擎会与种子导入并发写 `biz_vehicle_pass` 导致主键冲突（reset 脚本已内置探活检测，会直接报错提示）。

### 3. 启动后端（:8788）

```bash
npm run dev     # 或 node src/server.js
```

启动日志出现 `[live] 数据活性引擎已启动` 即正常——引擎会自动回填"今日"车辆流量并每 30 秒注入新放行记录，让大屏数字实时变化。

### 4. 启动前端（:3008）

```bash
cd ../frontend
pnpm install    # 或 npm install
npm run dev
```

### 5. 登录演示

浏览器打开 `http://localhost:3008`

- **账密登录**：登录页点演示账号快选（admin / sched01 / view01），填验证码即可；也可手输 `admin / admin123`
- **免密进入**：点击登录页「统一门户登录（模拟）」
- **RBAC 对比**：三个角色菜单不同——admin 全部、sched01 无系统管理、view01 只读大屏

**建议演示动线**（首页大屏右下角「演示导览」浮层可一键直达）：

1. 首页指挥大屏 —— 等 30 秒看数字活性引擎变化，点地图/滚动行进入国门
2. 国门大屏 —— Three.js 3D 模型（可切换 5 款）+ 副通道 Cesium 孪生 + AI 分析语音播报 + 四个调度弹窗
3. 数字孪生编辑器 —— 模型库放置 / 拖拽 / 恢复视角，所见即所得保存
4. 通关分析四屏 —— 预警分析切模式 → 拥堵调度下发策略 → 环节分析切智慧/传统 → 全区热力
5. 数据趋势 —— 货运高峰 6 图组 → 商品淡旺季 Top10
6. 调度指挥 —— 视频监控画面墙（点口岸切换）→ 模拟会议 → 设备看板下钻
7. 业务闭环 —— 预警规则编辑器试运行 → 排班计划批量排班提审 → 排班审核通过
8. 消息中心 —— 大屏下发任务/一键通知后点铃铛看未读，点击消息标已读
9. AI 助手 —— 拖拽悬浮球靠屏幕边缘吸附，点开看分析入口与对话框（大模型待对接）
10. 系统管理 —— 角色授权树 / 字典管理改一项看全站下拉联动 / 操作日志查痕迹；退出换 view01 登录看菜单差异

## 技术亮点速查（代码入口）

| 亮点                                                                               | 代码入口                                                                        |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| SM2 国密登录链（公钥→验证码→密文→JWT 8h）                                          | `backend/src/libs/sm2.js` · `frontend/src/views/Login.vue`                      |
| 数据活性引擎（30/60/300s 三档定时注入真实业务数据）                                | `backend/src/libs/liveSimulator.js`                                             |
| 菜单驱动动态路由（DB 菜单树 × glob 路由表权限匹配）                                | `frontend/src/router/index.ts` · `hooks/useAppRoute.ts`                         |
| Cesium 数字孪生编辑器（GLB Entity 落位/拖拽、选中态锁相机、恢复视角）              | `frontend/src/components/screen/TwinScene.vue` · `views/twin/editor.vue`        |
| 站内消息中心（已读/未读 + 任务下发/一键通知/报送回执实时接入）                     | `backend/src/routes/dispatch.js` · `frontend/src/components/AppMain.vue`        |
| 全局 AI 助手悬浮球（拖拽吸附，预留本地知识库私有化大模型对接）                     | `frontend/src/components/common/AiAssistant.vue`                                |
| 视频监控画面墙（默认渲染两路接入流 + 口岸整墙切换 + 布局切换）                     | `frontend/src/views/IntelligentEquipmentManage/videoManage/List.vue`            |
| 程序化虚构 GeoJSON（椭圆基形+正弦扰动+Chaikin 平滑+Voronoi 切市）                  | `frontend/scripts/gen-geojson.mjs`                                              |
| 卫星大屏双底图（Google/Tianditu JS API 动态加载，配置切换 + OverlayView 脉冲标注） | `frontend/src/components/map/GoogleMap.vue` · `TianDiMap.vue` · `config/map.ts` |
| 低代码平台（自研 HTML5 拖拽引擎 + JSON Schema 动态渲染器 + cropperjs 裁剪）        | `frontend/src/components/lowcode/ScreenDesigner.vue` · `views/lowcode/`         |
| 全景查看器（krpano 替代实现：Three.js 等距球 + 热点场景切换 + DOM 投影零漂移）     | `frontend/src/components/panorama/PanoramaViewer.vue`                           |
| Three.js GLB 模型查看器（自动适配/自动巡航/资源释放）+ CSS2D 业务点位              | `frontend/src/components/screen/SceneGLB.vue`                                   |
| Canvas 程序化模拟视频流                                                            | `frontend/src/components/screen/CameraSim.vue`                                  |
| 模拟视频会议（宫格/波形/聊天机器人）                                               | `frontend/src/components/screen/MeetingRoom.vue`                                |
| 指标规则编辑器（条件构建/表达式/试运行）                                           | `frontend/src/views/warningCenter/warningSetting/`                              |
| 统一响应/鉴权/日志中间件                                                           | `backend/src/middlewares/`                                                      |
| 确定性种子数据（mulberry32，15 万行可复现）                                        | `backend/scripts/seed.mjs`                                                      |

## 目录结构

```
smart-port-dispatch/
├── frontend/               # Vue3 + Vite + antd-vue 3.2 + pinia + echarts
│   ├── public/geo/         # 程序化生成的虚构省 GeoJSON（scripts/gen-geojson.mjs 产物）
│   ├── scripts/gen-geojson.mjs   # 椭圆基形+正弦扰动+Chaikin平滑+Voronoi 切 9 市
│   └── src/
│       ├── router/         # 三层路由：静态 + 根级大屏 + 菜单驱动动态挂载
│       ├── store/          # user/menu/dict/settings/tabs
│       ├── components/     # AppMain 布局 / ScreenLayout 大屏壳 / Scene2D5 / CameraSim / MeetingRoom …
│       └── views/          # 7 个业务模块 + 10 块大屏（演示版精简）
├── backend/                # Express 4 + mysql2 原生 SQL
│   ├── sql/                # 01_schema(44表) / 02_base(基础种子) / 03_data(批量种子·生成)
│   ├── scripts/            # seed.mjs(确定性种子) / reset.mjs(一键重建)
│   └── src/
│       ├── routes/         # auth/menu/dict/system/org/business/arrange/equipment/warning/stat/trend/screen/dispatch
│       ├── libs/           # sm2/captcha/excel/liveSimulator(数据活性引擎)
│       └── middlewares/    # response 包装 / auth(JWT) / accessLog / error
└── tools/mysql/            # 自带免安装 MySQL（可选）
```

## 菜单结构（演示版 8 组 15 项，种子见 backend/sql/02_base.sql）

首页（指挥大屏）· 国门大屏 ｜ 通关分析（预警分析/拥堵调度/环节分析/全区运行）｜ 数据趋势（货运高峰/商品淡旺季）｜ 调度指挥（视频监控/模拟会议/设备看板）｜ 预警监测（监测预警配置）｜ 排班管理（排班计划/排班审核）｜ 系统管理（用户管理/角色管理/操作日志/字典管理）｜ 低代码平台（表单设计器/表单展示）｜ 智慧地图

## 关键协议约定

- 统一响应 `{ code, data, message }`，成功 `code=200`，登录失效 `401/403`
- 分页：query `page`(1 起) + `size`，响应 `{ content, count }`
- token 放 `Authorization` 头（无 Bearer 前缀）
- 登录链：`/sm2/getPublicKey` → `/login/getCaptcha` → `/login`（SM2 密文 cipherMode=1）→ JWT(8h)
- 菜单驱动动态路由：`/menu/userMenu` 返回的 `url` 必须与前端 `src/router/**/*.route.ts` 的 path 一致

## 演示替代实现说明（相对真实系统的简化）

| 真实系统             | 本演示                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Three.js 3D 数字孪生 | 主通道 GLB 模型查看器 + **副通道 Cesium 卫星影像孪生**（含所见即所得编辑器 `/twin/editor`） |
| krpano 全景          | 2D 平面热点图                                                                               |
| flv/hls 真实视频流   | Canvas 程序化模拟流（CameraSim）                                                            |
| Jitsi 视频会议       | MeetingRoom 模拟（宫格/波形/聊天机器人）                                                    |
| 真实 AI 分析接口     | 基于真实聚合数据的模板拼句 + 打字机 + Web Speech 语音播报                                   |
| 大模型智能问答       | AI 助手交互层（悬浮球 + 分析入口 + 对话框）已就绪，**规划对接本地知识库训练的私有化大模型** |
| 天地图底图           | 程序化虚构 GeoJSON                                                                          |
| 单一窗口 SSO         | 模拟门户（mockLogin）                                                                       |

## 免责声明

本项目为个人学习与求职演示用途。全部数据由确定性种子算法生成，全部地名/编码/企业为虚构，与任何真实口岸、海关编码、企业无关。
