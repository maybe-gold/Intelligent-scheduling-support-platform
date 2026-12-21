# 系统架构图

> 配套 `README.md` 与 `TECH_STACK.md`。GitHub 原生渲染 Mermaid；可视化版本见 `docs/architecture-diagram.html`（浏览器直接打开）。

## 总体分层架构

```mermaid
flowchart TB
    BR["浏览器<br/>管理端 SPA · 数据大屏 · 中英双语"]

    subgraph FE["前端应用 · Vue 3.3 + TS + Vite（:3008 dev）"]
        direction LR
        SHELL["应用外壳<br/>AppMain 侧栏/多标签<br/>消息中心 · AI 助手悬浮球<br/>菜单驱动动态路由 · RBAC 守卫"]
        MODS["业务模块<br/>首页大屏 · 国门大屏 GLB<br/>Cesium 孪生编辑器 · 通关分析×4<br/>数据趋势 · 视频监控墙<br/>排班闭环 · 智慧地图<br/>低代码平台 · 系统管理×4"]
        UTIL["公共设施<br/>DataTable · ListLayout · Chart<br/>mapLoader（预热+重试）<br/>useRequestList · usePolling<br/>SM2 加密 · i18n · 水印"]
    end

    subgraph GW["接入层"]
        NG["Nginx :80<br/>静态托管 + /api 反向代理"]
        VITE["Vite dev :3008<br/>/api 代理 → :8788"]
    end

    subgraph BE["后端 · Node 18+ · Express 4（ESM，:8788 · pm2）"]
        direction LR
        MW["中间件链<br/>JWT 鉴权 → 统一响应<br/>→ 操作日志 → 错误兜底"]
        RT["领域路由 ×16<br/>auth / menu / dict / system<br/>business / arrange / equipment<br/>warning / stat / trend / screen<br/>dispatch / lowcode / pano / geo<br/>twinScene"]
        LIBS["LIBS<br/>sm2 国密 · svg-captcha<br/>exceljs · liveSimulator<br/>freightSeed"]
        DAO["DAO<br/>mysql2 连接池<br/>参数化查询"]
    end

    subgraph DATA["数据层"]
        MYSQL[("MySQL 8 · 44 表<br/>sys_* RBAC/字典/日志/消息<br/>biz_* 通关 · sch_* 排班<br/>eq_* 设备 · disp_* 调度 · warn_* 预警")]
        ASSET["静态资产<br/>GeoJSON · GLB · 全景图"]
    end

    BR -->|"HTTPS"| GW
    VITE -->|"/api 代理"| BE
    NG -->|"/api 反代"| BE
    GW --> FE
    FE -->|"HTTPS（SM2 密文 + JWT）"| BE
    BE --> DAO --> MYSQL
    ASSET --- FE
```

## 横切能力

```mermaid
flowchart LR
    subgraph CI["交付链"]
        PUSH[git push 私有库] --> JENKINS["Jenkins 3min 轮询"]
        JENKINS --> DEPLOY["deploy.sh<br/>增量 SQL 补丁 → 构建<br/>→ pm2 reload → 健康检查"]
    end
    subgraph MIRROR["公开镜像链"]
        PUSH --> ACT["GitHub Actions<br/>泄漏体检 → 净化快照"]
        ACT --> PUB[("公开仓库<br/>Intelligent-scheduling-<br/>support-platform")]
    end
    subgraph MSG["消息链"]
        SRC["任务下发 / 一键通知 / 报送回执"] --> SYSMSG[("sys_message 未读")]
        SYSMSG --> BELL["铃铛角标 +1 → 已读回执"]
    end
    subgraph SEC["安全横切"]
        SM2C["SM2 国密登录链"]
        JWT2["JWT · RBAC 三层"]
        AUDIT["操作日志审计"]
    end
```

## 外部依赖

| 依赖 | 用途 | 备注 |
|---|---|---|
| 天地图 / Google Maps | 卫星底图（`VITE_MAP_PROVIDER` 切换） | 密钥走 env；mapLoader 预热 + 重试 |
| GitHub | 私有源码 + Actions 公开镜像同步 | 服务器侧凭证 store 免密 |
| 腾讯云 ECS | 部署宿主（Nginx + pm2 + Jenkins） | 防火墙放行 80/443/22 |

## 关键设计决策

| 决策 | 理由 |
|---|---|
| 菜单驱动动态路由 | DB 菜单树 × glob 路由表权限匹配，RBAC 只改数据不改代码 |
| ListLayout 实测高度下发 | 表格滚动高度由布局组件实测（表头/分页 DOM），页面只消费 slot prop，杜绝魔法数错位 |
| 选中态锁相机（TwinScene） | 模型拖拽与地图交互冲突的状态机解法：选中即禁用相机，取消选中恢复 |
| mapLoader 预热 + 轮询核心就绪 | 天地图 `api?v=4.0` 是异步多模块引导加载器，onload ≠ 可用；等待 T.Map/T.Label 就绪再初始化 |
| 净化快照同步公开仓库 | git archive 只带追踪文件 + 泄漏体检 + 链式快照提交，不携带私有库历史 |
| AI 助手交互层先行 | 悬浮球（拖拽吸附/趴门姿态）+ 分析入口 + 对话框就绪，规划对接本地知识库训练的私有化大模型 |
