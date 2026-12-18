# 技术栈说明

> 配套 `README.md` 使用，面向想快速了解本项目实现方式与选型理由的读者。
> 全部依赖均为开源/免费方案，业务数据程序化虚构，零机密、零第三方付费服务（地图密钥可自行免费申请）。

## 总体架构

```
浏览器
  │
  ├──────── Vue3 SPA（frontend，dev :3008）
  │            │  /api 代理（VITE_PROXY_TARGET）
  ▼            ▼
Express API（backend，:8788） ──── mysql2 连接池 ──── MySQL 8（:3306，tools/mysql 免安装版）
```

- 开发态：Vite Dev Server 承载页面并代理 `/api`；生产构建由 `VITE_APP_API_URL` 直连后端。
- 一键拉起：根目录 `start-all.bat`（自动检测 3306 → 依次拉起 MySQL、后端、前端）。

## 前端（frontend/）

| 分类         | 技术                                  | 版本   | 用途                                                                                                                                                                                       |
| ------------ | ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 框架         | Vue                                   | 3.3.4  | Composition API + `<script setup>` 单文件组件                                                                                                                                              |
| 语言         | TypeScript                            | 5.4    | 全量 TS，`vue-tsc --noEmit` 随构建类型检查                                                                                                                                                 |
| 构建         | Vite                                  | 4.5    | dev server / 生产构建，`@` 别名，env 体系                                                                                                                                                  |
| UI 组件      | ant-design-vue                        | 3.2.20 | 全量注册 + `@ant-design/icons-vue` 图标白名单                                                                                                                                              |
| 路由         | vue-router                            | 4.2    | history 模式、菜单动态路由、多标签页 keep-alive（`components/AppMain.vue`）                                                                                                                |
| 状态         | pinia 2 + pinia-plugin-persistedstate | —      | 用户/菜单/标签页/偏好持久化                                                                                                                                                                |
| 图表         | echarts                               | 5.5    | 全局封装 `components/chart/Chart.vue`（主题、注册、按需 chartType）                                                                                                                        |
| 3D / 全景    | three                                 | 0.187  | 国门大屏 GLB 模型（`screen/SceneGLB.vue`）+ 自研等距柱状全景查看器（`panorama/`，krpano 替代实现）                                                                         |
| 3D 地球      | cesium                                | 1.148  | 数字孪生副通道（天地图卫星影像 + GLB Entity 按经纬度落位，`screen/TwinScene.vue`）与所见即所得场景编辑器（`views/twin/editor.vue`）                                        |
| 开放地图引擎 | openlayers                            | 10.11  | 智慧地图演示模块（`views/openlayers/demo/`）：多底图（天地图/OSM）、矢量标注、Overlay 弹窗、聚合、热力图、绘制测量（ol/sphere 测距测面）、飞行动画、电子围栏绘制（数据入库供在途监管渲染） |
| 地图         | Google Maps JS API / 天地图           | —      | 双底图引擎按 `VITE_MAP_PROVIDER` 切换（`components/map/`：GoogleMap / TianDiMap / FictionalMap），GeoJSON 由 `npm run geo` 程序化生成                                                      |
| 模拟视频流   | Canvas（自研 CameraSim）              | —      | `screen/CameraSim.vue` 程序化生成监控画面，无真实摄像头依赖                                                                                                                                |
| HTTP         | axios                                 | 1.6    | 统一封装 `utils/http.ts`（拦截器：token 注入、SM2 加密、错误提示）                                                                                                                         |
| 时间         | dayjs                                 | 1.11   | 中文 locale 全局配置                                                                                                                                                                       |
| Excel        | xlsx（SheetJS）                       | 0.18   | 前端表格导入导出                                                                                                                                                                           |
| 图片裁剪     | cropperjs                             | 1.7    | 低代码大屏图片部件裁剪                                                                                                                                                                     |
| 滚动         | vue3-seamless-scroll                  | 2.0    | 大屏滚动表                                                                                                                                                                                 |
| 进度条       | nprogress                             | 0.2    | 路由切换顶部进度                                                                                                                                                                           |
| 国密         | sm-crypto                             | 0.3    | 登录密码 SM2 加密后传输                                                                                                                                                                    |
| 国际化       | vue-i18n                              | 11.4   | 中/英双语（Composition 模式），`src/i18n/` 统一语言包，语言偏好持久化                                                                                                                      |
| 样式         | sass + less                           | —      | SCSS 业务样式；less 仅用于 antd 主题变量（primary `#00599C`）                                                                                                                              |
| 单测         | vitest                                | 2.x    | 纯函数单测（如 `router/utils.test.ts` 菜单打平）                                                                                                                                           |

> 说明：TailwindCSS 已移除（postcss 插件与 tailwind.config.js 删除、package.json 去除依赖），样式由 SCSS + antd less 主题承担。

## 后端（backend/）

Node.js ≥ 18，ESM（`"type": "module"`），无框架二级依赖，经典 Express 分层：

```
src/
├── routes/        15 个领域路由（auth/stat/screen/dispatch/warning/arrange/equipment/lowcode/pano/...）
├── controllers/   参数校验与编排
├── services/      业务逻辑（含 liveSimulator 数据活性引擎）
├── dao/pool.js    mysql2 连接池（单例）
├── middlewares/   auth（JWT）/ response（统一 code/data/message 包装）/ error / accessLog
├── libs/          sm2（国密）/ captcha（svg-captcha）/ excel（exceljs 导出）
└── config/        dotenv 配置读取
```

| 依赖         | 版本 | 用途                           |
| ------------ | ---- | ------------------------------ |
| express      | 4.19 | 路由与中间件                   |
| mysql2       | 3.9  | 连接池 + 参数化查询（防注入）  |
| jsonwebtoken | 9.0  | JWT 签发/校验                  |
| sm-crypto    | 0.3  | SM2 登录密文解密（与前端配对） |
| svg-captcha  | 1.4  | 登录图形验证码                 |
| multer       | 1.4  | 文件上传                       |
| exceljs      | 4.4  | 服务端 Excel 导出              |
| dotenv       | 16.4 | 环境变量                       |

开发脚本：`npm run dev`（`node --watch` 热重启）、`npm run seed` / `npm run reset`（种子数据）、`npm run test`（node:test）；`node scripts/apply-sql.mjs sql/xx.sql` 应用增量 SQL 补丁（不重建库）。

## 数据层

- **MySQL ≥ 8.0**；`tools/mysql/` 提供免安装版，仅监听本机，开箱即用。
- SQL 三段式：`sql/01_schema.sql`（建库建表）→ `02_base.sql`（基础字典/账号）→ `03_data.sql`（业务演示数据）。
- 所有业务名称（云岭省、星门港 XSMG 等 8 口岸、卡口编码、地图 GeoJSON）均为程序化虚构。

## 近期迭代模块

- **消息中心**：顶栏铃铛弹窗（消息通知 + 今日预警双页签）。`sys_message` 表（`user_id` / `msg_type` / `is_read`）承载已读未读；国门大屏「任务下发」「一键通知」与报送回执经 `/task`、`/dispatchRecord`、`/report/send` 实时写入，角标即未读数（`routes/dispatch.js` · `components/AppMain.vue`）。
- **AI 助手**：全局可拖拽悬浮机器人（挂载于 `App.vue` 全局可见）——窗口左右 20% 区域松手自动吸附屏幕边缘，露半身 + 30° 倾斜"趴门"姿态，位置持久化 localStorage；面板含口岸态势分析入口与对话输入框。**交互层已就绪，规划对接基于本地知识库训练的私有化大模型**（`components/common/AiAssistant.vue`）。
- **数字孪生场景编辑器**：Cesium 所见即所得——模型库点击放置、选中即锁相机（拖拽只动模型，不与地图交互打架）、点击空白/按钮取消选中、恢复视角一键回中心、放置模型名称自动同步模型库命名。
- **视频监控画面墙**：口岸→摄像头两级树 + 拉流状态管理；默认渲染前两路已接入流，点击口岸整墙切换，单/四/九画面布局。
- **系统管理扩展**：角色管理（CRUD + 菜单授权树，保存自动补父级）、字典管理（组/值二级维护，保存即刷新全站下拉 store）、操作日志（中间件自动记录全部写操作：人/模块/动作/IP/耗时）。

## 安全设计（演示定位）

- 登录链路：图形验证码 → 前端 SM2 加密 → 后端解密 → JWT 签发 → 路由守卫 + 按钮级权限点。
- SQL 全参数化；统一响应包装与错误中间件兜底。
- 演示账号三角色（admin / sched01 / view01）菜单与按钮权限差异，用于 RBAC 展示。
- 全站平铺"演示水印"，截图可溯源（`VITE_WATERMARK_*` 可关）。

## 环境与启动

| 端口 | 服务          | 说明                     |
| ---- | ------------- | ------------------------ |
| 3008 | 前端 Vite dev | `VITE_PORT` 可改         |
| 8788 | 后端 Express  | `PORT`（backend/.env）   |
| 3306 | MySQL         | 免安装版仅监听 127.0.0.1 |

- 双端 env 模板：`frontend/env.example`、`backend/env.example`，复制为 `.env` 后按需修改（含地图密钥、水印文案、JWT_SECRET 等）。
- 命名规范见 `docs/NAMING.md`。
