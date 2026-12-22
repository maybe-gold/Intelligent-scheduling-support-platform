# Xingshu Port Intelligent Dispatch Support Platform (Personal Demo Project)

[简体中文](README.md) | **English**

> A **full-stack demo project** faithfully modeled on port logistics dispatch operations: Vue 3 admin console + data dashboards + Cesium digital twin + Express API + MySQL seed data.
> All business names (Yunnan Province, the 8 ports of Xingshu Port such as XSMG, checkpoint codes, map GeoJSON) are **programmatically fictional** and contain no real ports, companies, or classified information — safe to use for personal showcase.

![stack](https://img.shields.io/badge/Vue%203.3-antd--vue%203.2-blue) ![backend](https://img.shields.io/badge/Express%204-mysql2-green)

**▶ Demo video** (Bilibili, full feature tour in 10 minutes — narrated in Chinese): <https://www.bilibili.com/video/BV12AUrzwE6o>

## UI Preview

**Login / Home Command Dashboard**

| Login (SM2 national crypto + demo account quick-fill + mock SSO) | Home dashboard (satellite imagery + 8 port markers + data liveness engine) |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Login](docs/screenshots/login.png)                             | ![Home dashboard](docs/screenshots/dashboard1.png)                         |

| Full-screen map + vehicle track replay (G8511 live track) | Clearance time detail modal (per-stage durations per vehicle) |
| --------------------------------------------------------- | ------------------------------------------------------------- |
| ![Full-screen map with track replay](docs/screenshots/dashboard2.png) | ![Clearance time detail](docs/screenshots/dashboard3.png) |

| Bilingual UI switch (vue-i18n) |     |
| ------------------------------ | --- |
| ![English UI](docs/screenshots/english.png) | |

**Border Gate Dashboard (main channel: Three.js GLB + secondary channel: Cesium digital twin)**

| Dashboard overview (GLB street + business point annotations + 4 dispatch entries) | Street patrol mode (first-person cruise + point popups) |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------- |
| ![Gateway overview](docs/screenshots/gateway1.png)                                 | ![Street patrol](docs/screenshots/gateway2.png)         |

| Switchable models (5 GLB assets · weather effects) | Secondary channel Cesium digital twin (satellite imagery + placed devices) |
| -------------------------------------------------- | --------------------------------------------------------------------------- |
| ![Model switch](docs/screenshots/gateway3.png)     | ![Secondary twin](docs/screenshots/gateway4.png)                            |

| Secondary twin, another angle (click a model for its data) | AI trend analysis (template narration + voice broadcast) |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| ![Secondary angle](docs/screenshots/gateway5.png)           | ![AI trend analysis](docs/screenshots/gateway6.png)       |

| Dispatch task assignment | SMS reminder |
| ------------------------ | ------------- |
| ![Task assignment](docs/screenshots/gateway9.png) | ![SMS reminder](docs/screenshots/gateway10.png) |

| Start video dispatch (mock meeting) | One-click notice / clearance optimization suggestion |
| ------------------------------------ | ----------------------------------------------------- |
| ![Video dispatch](docs/screenshots/gateway11.png) | ![One-click notice](docs/screenshots/gateway12.png) |

**Digital Twin Scene Editor (Cesium WYSIWYG)**

| Editor overview (model library placement · placed list · scene settings) | Selected model (gold-ring highlight · camera locked · rotate/scale sliders) |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Editor overview](docs/screenshots/twin-editor.jpg)                      | ![Selected model](docs/screenshots/gateway7.png)                             |

| Placement overview (one-click "restore view" recenters) |     |
| -------------------------------------------------------- | --- |
| ![Placement overview](docs/screenshots/gateway8.png)     |     |

**Clearance Analytics (4 screens)**

| Warning analysis (4-mode switch) | Congestion dispatch (strategy push) |
| --------------------------------- | ------------------------------------ |
| ![Warning analysis](docs/screenshots/earlyWarning.png) | ![Congestion dispatch](docs/screenshots/dispath.png) |

| Clearance stage analysis (smart vs. traditional) | Network-wide operations (time-banded traffic heatmap) |
| -------------------------------------------------- | ------------------------------------------------------ |
| ![Stage analysis](docs/screenshots/runSchedule.png) | ![Network-wide operations](docs/screenshots/analyse.png) |

**Data Trends**

| Freight peak trends (6-chart group) | Seasonal products (quarterly Top 10) |
| ------------------------------------ | -------------------------------------- |
| ![Freight peaks](docs/screenshots/freight.png) | ![Seasonal products](docs/screenshots/products.png) |

**Dispatch Command**

| Dispatch command meeting (grid / waveform / chat bot) | Video monitoring (port→camera tree + video wall) |
| ------------------------------------------------------- | -------------------------------------------------- |
| ![Command meeting](docs/screenshots/dispatchCommand.png) | ![Video monitoring](docs/screenshots/videomange.png) |

| Equipment dashboard (3D map bars scale with device count) |     |
| ----------------------------------------------------------- | --- |
| ![Equipment dashboard](docs/screenshots/equipmentSignage.png) |     |

**Warning Monitoring / Shift Scheduling**

| Warning indicator config (rule editor) | Shift plan (calendar + batch scheduling) |
| ---------------------------------------- | ------------------------------------------ |
| ![Warning config](docs/screenshots/warningSetting.png) | ![Shift plan](docs/screenshots/scheduingManage.png) |

| Shift audit (submit→audit loop) |     |
| -------------------------------- | --- |
| ![Shift audit](docs/screenshots/scheduingCheck.png) |     |

**Smart Map (OpenLayers, 5 feature pages)**

| Port overview (3 basemaps + 8 ports + G8511 corridor) | Vehicle clustering (auto split/merge on zoom) |
| -------------------------------------------------------- | ---------------------------------------------- |
| ![Port overview](docs/screenshots/demo.png)              | ![Vehicle clustering](docs/screenshots/demo2.png) |

| Traffic heatmap (corridor density) | Draw & measure (distance / area · geodesic) |
| ------------------------------------ | -------------------------------------------- |
| ![Traffic heatmap](docs/screenshots/demo3.png) | ![Draw & measure](docs/screenshots/demo4.png) |

| Geofence (draw to DB + enable/disable) |     |
| --------------------------------------- | --- |
| ![Geofence](docs/screenshots/demo5.png) |     |

**In-Transit Monitoring / Panorama Tour / Message Center**

| In-transit monitoring (corridor + roadside video + warning fence) | Panorama tour (custom Three.js viewer) |
| ------------------------------------------------------------------- | --------------------------------------- |
| ![In-transit monitoring](docs/screenshots/monitor.png)              | ![Panorama tour](docs/screenshots/tour.png) |

| Panorama · scene switch | Message center (read/unread, live task feed) |
| ------------------------- | ---------------------------------------------- |
| ![Panorama switch](docs/screenshots/tour2.png) | ![Message center](docs/screenshots/message.png) |

**Low-Code Platform**

| Form designer (11 draggable field types + property panel) | Screen designer (14 drag/zoom widgets) |
| ------------------------------------------------------------ | ---------------------------------------- |
| ![Form designer](docs/screenshots/designer1.png)             | ![Screen designer](docs/screenshots/designer2.png) |

| Form/screen dual renderer (published = WYSIWYG) |     |
| ------------------------------------------------- | --- |
| ![Renderer](docs/screenshots/designer3.png)       |     |

**System Management**

| User management (button-level permission points) | Role management (menu authorization tree) |
| --------------------------------------------------- | -------------------------------------------- |
| ![User management](docs/screenshots/user.jpg)       | ![Role management](docs/screenshots/rolelist.png) |

| Dictionary management (two-level groups/values, global dropdown sync) | Operation log (all writes auto-recorded) |
| ----------------------------------------------------------------------- | ------------------------------------------- |
| ![Dictionary management](docs/screenshots/dict.jpg)                     | ![Operation log](docs/screenshots/operate-log.jpg) |

## Feature Overview (demo edition: ~30 pages/dashboards, curated around technical highlights)

- **Login & auth**: SM2 national-crypto encryption + image captcha + JWT + mock unified-portal SSO; one-click demo account fill on the login page
- **Home command dashboard** `/voucher/manage`: **dual satellite basemaps** (`VITE_MAP_PROVIDER` switches `google` for international / `tianditu` for domestic demo; centered on Kunming, 8 pulsing port markers, click through to the border gate dashboard), three clearance statistics modules, auto-scrolling declaration table, **data liveness engine** (numbers really change on a 30s poll), **demo guide overlay** (one-click jumps along the tour route)
- **Border gate dashboard** `/voucher/gateway`: main channel **Three.js GLB 3D models** (5 switchable models + OrbitControls + **business point annotations**, click for metric details) + **secondary channel Cesium digital twin** (Tianditu satellite imagery + GLB devices placed by lat/lng, config-driven) + AI trend analysis (typewriter + voice broadcast) + task/SMS/video/one-click notice dispatch modals, closed loop
- **Digital twin scene editor** `/twin/editor`: Cesium WYSIWYG — place models from the library by click, **selecting locks the camera** (dragging moves only the model, never fights the map), click blank space or a button to deselect, one-click "restore view", placed-model names auto-sync with the latest library naming
- **Message center**: bell popover (notifications + today's warnings tabs), read/unread state, mark one/all read; **border-gate "task assignment", "one-click notice" and report receipts stream into the message list in real time**, the badge is the unread count
- **AI assistant**: global draggable floating robot — auto-snaps to the screen edge within the left/right 20% zones, position persisted; panel offers clearance-time analysis, traffic forecast, device health check and warning summary entries plus a chat input, **planned to connect a privately deployed LLM trained on a local knowledge base** (interaction layer ready, analysis capability pending)
- **Clearance analytics (4 screens)**: warning analysis (4 modes), congestion dispatch (strategy push), clearance stage analysis (smart vs. traditional), network-wide operations (time-banded traffic heatmap)
- **Data trends**: freight peak trends (6-chart group), seasonal products (quarterly Top 10)
- **Dispatch command**: **video monitoring page** (port→camera two-level tree + pull-state management; the video wall defaults to the first two connected streams, clicking a port switches the whole wall, 1/4/9 layouts), mock video conference (grid/waveform/chat bot), equipment dashboard (map drill-down)
- **Warning monitoring**: warning indicator config — rule editor (conditions/expressions/thresholds/copy templates/dry-run)
- **Shift scheduling loop**: calendar scheduling + batch scheduling + submit + shift audit, complete review flow
- **Low-code platform**: form designer (11 draggable field types + property panel + Schema JSON preview) + screen designer (14 freely draggable/zoomable widgets — cropperjs crop, ECharts charts, CameraSim video feeds, clock) + form/screen dual renderers (config is what you see, submissions persist to DB)
- **Smart map**: OpenLayers showcase — three basemaps (OSM/Tianditu vector/imagery), 8 vector port markers + click popups, G8511 transport corridor, in-transit vehicle clustering, traffic heatmap, draw-to-measure (distance/area, geodesic), fly-to animation from the list, **geofences** (draw yellow warning areas into the DB + enable/disable, feeding the in-transit monitoring layer)
- **Panorama tour**: custom Three.js panorama viewer (krpano replacement) — equirectangular panorama + hotspot scene transitions (cross-fade) + drag look-around + wheel zoom, CC0 panorama assets
- **In-transit monitoring**: G8511 Kunming–Mohan corridor on satellite imagery + 8 roadside camera points, click for video player (fullscreen toggle) + **warning geofences** (enabled fences drawn in the Smart Map rendered as low-opacity yellow areas + legend counter)
- **System management**: user management (button-level permission points), **role management** (CRUD + menu authorization tree, auto-completes parents), **dictionary management** (two-level groups/values, saving refreshes every dropdown site-wide), **operation log** (middleware auto-records every write: user/module/action/IP/duration)

## Quick Start

> 📦 **Deploy to a cloud server (Ubuntu)**: covers Nginx / MySQL / pm2 / public access.

**One-click start (recommended)**: after installing dependencies, double-click `start-all.bat` in the repo root — it starts MySQL (if not running), the backend on :8788, and the frontend on :3008 in three windows; open `http://localhost:3008`. First-time users should complete steps 1–2 below (MySQL init + database seeding) first.

### 0. Requirements

- Node.js ≥ 18 (development used v24)
- MySQL ≥ 8.0 (or use the bundled portable MySQL, see below)

### 0.5 Environment config (env templates for both apps)

```bat
cd frontend && copy env.example .env   # fill VITE_TIANDITU_KEY etc.
cd backend && copy env.example .env    # fill DB_PASSWORD / JWT_SECRET etc.
```

| Key | File | Purpose |
| --- | ---- | ------- |
| `VITE_MAP_PROVIDER` | frontend/.env | Basemap engine: `google` (international, default) / `tianditu` (domestic demo) |
| `VITE_MAP_CENTER_LNG/LAT` | frontend/.env | Default view center (defaults to Kunming) |
| `VITE_MAP_ZOOM` | frontend/.env | Default zoom (default 6, all 8 ports visible province-wide) |
| `VITE_GOOGLE_MAP_KEY` | frontend/.env | Google Maps key (provider=google) |
| `VITE_TIANDITU_KEY` | frontend/.env | Tianditu key (provider=tianditu) |
| `VITE_PROXY_TARGET` | frontend/.env | Backend API address; dev proxy `/api` targets it (default 8788) |
| `VITE_PORT` | frontend/.env | Frontend dev port (default 3008) |
| `VITE_WATERMARK_*` | frontend/.env | Site-wide demo watermark: `ENABLED` (default on) / `TEXT` (default "Demo project · for demonstration only", multi-line via `\|`) / `FONT_SIZE`, `OPACITY`, `ROTATE`, `COLOR`, `GAP_X/Y` |
| `PORT` / `DEMO_LIVE` | backend/.env | Backend port / data liveness engine switch |
| `DB_*` | backend/.env | MySQL connection (portable build defaults to root, empty password) |
| `JWT_SECRET` | backend/.env | JWT signing secret (use a strong random string in production) |

### 1. Database

**Option A: bundled MySQL (recommended, zero install)**

`tools/downloads/` ships the MySQL 8.0.28 portable zip (if missing, download from the Aliyun mirror):

```bash
cd tools/downloads
curl -o mysql-8.0.28-winx64.zip https://mirrors.aliyun.com/mysql/MySQL-8.0/mysql-8.0.28-winx64.zip
cd ../mysql
/c/Windows/System32/tar.exe -xf ../downloads/mysql-8.0.28-winx64.zip   # extract into tools/mysql/
```

Initialize and start (listens on localhost only, root with empty password):

```bat
:: double-click, or run from a terminal
tools\mysql\start-mysql.bat
```

**Option B: existing MySQL**

Make sure root can log in locally, or pass `--host/--user/--password` to `backend/scripts/reset.mjs`.

### 2. Create the DB + import seed data (~150k rows, 1-3 min)

```bash
cd backend
npm install
npm run seed    # generates 03_data.sql (mulberry32 fixed seed, deterministic)
npm run reset   # runs 01_schema.sql → 02_base.sql → 03_data.sql
npm test        # node:test: SM2 round-trip / password hash consistency
```

Frontend:

```bash
cd frontend
pnpm install    # or npm install
npm test        # vitest: menu tree flattening / route permission matching
npm run dev
```

> ⚠ Stop the backend before rebuilding: the liveness engine concurrently writes `biz_vehicle_pass` during seed import causing key conflicts (reset.mjs has a built-in liveness probe that fails fast with a clear message).

### 3. Start the backend (:8788)

```bash
npm run dev     # or node src/server.js
```

`[live] data liveness engine started` in the log means you're good — the engine backfills "today's" traffic and injects new release records every 30 seconds so dashboard numbers change in real time.

### 4. Start the frontend (:3008)

```bash
cd ../frontend
pnpm install    # or npm install
npm run dev
```

### 5. Demo login

Open `http://localhost:3008`

- **Password login**: use the demo account quick-select on the login page (admin / sched01 / view01) and fill the captcha; or type `admin / admin123`
- **No-password entry**: click "Unified portal login (mock)" on the login page
- **RBAC comparison**: three roles see different menus — admin sees everything, sched01 has no System Management, view01 is read-only dashboards

**Suggested demo tour** (the "Demo Guide" overlay on the home dashboard bottom-right jumps to each stop):

1. Home command dashboard — wait 30s for the liveness engine, click the map/scrolling rows to enter the border gate
2. Border gate dashboard — Three.js 3D models (5 switchable) + secondary channel Cesium twin + AI voice analysis + four dispatch modals
3. Digital twin editor — place/drag models from the library, restore view, WYSIWYG save
4. Clearance analytics ×4 — switch warning modes → push congestion strategies → smart/traditional comparison → network-wide heatmap
5. Data trends — freight peak 6-chart group → seasonal products Top 10
6. Dispatch command — video monitoring wall (click a port to switch) → mock meeting → equipment dashboard drill-down
7. Business loops — dry-run the warning rule editor → batch shifts and submit → approve in shift audit
8. Message center — dispatch a task/one-click notice from the border gate, then click the bell to see unread; click a message to mark it read
9. AI assistant — drag the floating orb to a screen edge (it snaps and peeks), open to see analysis entries and the chat box (LLM integration pending)
10. System management — role authorization tree / change one dictionary entry and watch site-wide dropdowns / operation log; log out and re-login as view01 to compare menus

## Tech Highlights (code entry points)

| Highlight | Code entry |
| --------- | ----------- |
| SM2 national-crypto login chain (public key → captcha → ciphertext → JWT 8h) | `backend/src/libs/sm2.js` · `frontend/src/views/Login.vue` |
| Data liveness engine (30/60/300s scheduled injection of realistic data) | `backend/src/libs/liveSimulator.js` |
| Menu-driven dynamic routes (DB menu tree × glob route table permission matching) | `frontend/src/router/index.ts` · `hooks/useAppRoute.ts` |
| Cesium digital twin editor (GLB Entity placement/drag, camera lock on select, restore view) | `frontend/src/components/screen/TwinScene.vue` · `views/twin/editor.vue` |
| Message center (read/unread + task dispatch / one-click notice / report receipts, live) | `backend/src/routes/dispatch.js` · `frontend/src/components/AppMain.vue` |
| Global AI assistant floating orb (drag-to-snap, private LLM on local knowledge base planned) | `frontend/src/components/common/AiAssistant.vue` |
| Video monitoring wall (first two connected streams by default + per-port wall switching + layouts) | `frontend/src/views/IntelligentEquipmentManage/videoManage/List.vue` |
| Programmatically fictional GeoJSON (ellipse base + sine perturbation + Chaikin smoothing + Voronoi districts) | `frontend/scripts/gen-geojson.mjs` |
| Dual satellite basemaps (Google/Tianditu JS API dynamic loading + OverlayView pulse markers) | `frontend/src/components/map/GoogleMap.vue` · `TianDiMap.vue` · `config/map.ts` |
| Low-code platform (in-house HTML5 drag engine + JSON Schema renderers + cropperjs) | `frontend/src/components/lowcode/ScreenDesigner.vue` · `views/lowcode/` |
| Panorama viewer (krpano replacement: Three.js equirect sphere + hotspot scene switch + DOM projection, zero drift) | `frontend/src/components/panorama/PanoramaViewer.vue` |
| Three.js GLB model viewer (auto-fit/auto-cruise/disposal) + CSS2D business points | `frontend/src/components/screen/SceneGLB.vue` |
| Canvas procedurally-simulated video feed | `frontend/src/components/screen/CameraSim.vue` |
| Mock video conference (grid/waveform/chat bot) | `frontend/src/components/screen/MeetingRoom.vue` |
| Indicator rule editor (condition builder/expressions/dry-run) | `frontend/src/views/warningCenter/warningSetting/` |
| Unified response / auth / logging middleware | `backend/src/middlewares/` |
| Deterministic seed data (mulberry32, 150k reproducible rows) | `backend/scripts/seed.mjs` |

## Directory Structure

```
smart-port-dispatch/
├── frontend/               # Vue3 + Vite + antd-vue 3.2 + pinia + echarts
│   ├── public/geo/         # programmatically generated fictional province GeoJSON (scripts/gen-geojson.mjs output)
│   ├── scripts/gen-geojson.mjs   # ellipse base + sine perturbation + Chaikin smoothing + Voronoi districts
│   └── src/
│       ├── router/         # three-layer routing: static + root-level dashboards + menu-driven dynamic mounting
│       ├── store/          # user/menu/dict/settings/tabs
│       ├── components/     # AppMain shell / ScreenLayout dashboard shell / Scene2D5 / CameraSim / MeetingRoom …
│       └── views/          # 7 business modules + 10 dashboards (demo edition)
├── backend/                # Express 4 + mysql2 raw SQL
│   ├── sql/                # 01_schema(44 tables) / 02_base(base seed) / 03_data(bulk seed · generated)
│   ├── scripts/            # seed.mjs(deterministic seed) / reset.mjs(one-click rebuild)
│   └── src/
│       ├── routes/         # auth/menu/dict/system/org/business/arrange/equipment/warning/stat/trend/screen/dispatch
│       ├── libs/           # sm2/captcha/excel/liveSimulator(data liveness engine)
│       └── middlewares/    # response wrapper / auth(JWT) / accessLog / error
└── tools/mysql/            # bundled portable MySQL (optional)
```

## Menu Structure (demo edition: 8 groups / 15 items, seeds in backend/sql/02_base.sql)

Home (command dashboard) · Border Gate Dashboard ｜ Clearance Analytics (warnings / congestion dispatch / stage analysis / network-wide) ｜ Data Trends (freight peaks / seasonal products) ｜ Dispatch Command (video monitoring / mock meeting / equipment dashboard) ｜ Warning Monitoring (indicator config) ｜ Shift Scheduling (plan / audit) ｜ System Management (users / roles / operation log / dictionaries) ｜ Low-Code Platform (form designer / form render) ｜ Smart Map

## Key API Conventions

- Unified response `{ code, data, message }`; success `code=200`; session expired `401/403`
- Pagination: query `page` (1-based) + `size`; response `{ content, count }`
- Token goes in the `Authorization` header (no Bearer prefix)
- Login chain: `/sm2/getPublicKey` → `/login/getCaptcha` → `/login` (SM2 ciphertext cipherMode=1) → JWT (8h)
- Menu-driven dynamic routes: the `url` returned by `/menu/userMenu` must match a path in `frontend/src/router/**/*.route.ts`

## Demo Substitutions (vs. a real production system)

| Real system | This demo |
| ----------- | --------- |
| Three.js 3D digital twin | Main-channel GLB model viewer + **secondary-channel Cesium satellite twin** (with a WYSIWYG editor at `/twin/editor`) |
| krpano panoramas | 2D plane hotspot map |
| flv/hls live video | Canvas procedurally-simulated feeds (CameraSim) |
| Jitsi video conference | MeetingRoom mock (grid/waveform/chat bot) |
| Real AI analysis API | Template narration over real aggregated data + typewriter + Web Speech broadcast |
| LLM chat / Q&A | AI assistant interaction layer (floating orb + analysis entries + chat box) ready, **private LLM trained on a local knowledge base planned** |
| Tianditu basemaps | Programmatically fictional GeoJSON |
| Single-window SSO | Mock portal (mockLogin) |

## Disclaimer

This project is for personal learning and job-seeking demonstration purposes. All data is generated by a deterministic seed algorithm; all place names / codes / companies are fictional and unrelated to any real port, customs code, or company.
