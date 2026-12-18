import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { responseMiddleware } from "./middlewares/response.js";
import { authMiddleware } from "./middlewares/auth.js";
import { accessLogMiddleware } from "./middlewares/accessLog.js";
import { errorMiddleware } from "./middlewares/error.js";
import authRoutes from "./routes/auth.js";
import menuRoutes from "./routes/menu.js";
import dictRoutes from "./routes/dict.js";
import systemRoutes from "./routes/system.js";
import orgRoutes from "./routes/org.js";
import businessRoutes from "./routes/business.js";
import arrangeRoutes from "./routes/arrange.js";
import equipmentRoutes from "./routes/equipment.js";
import warningRoutes from "./routes/warning.js";
import statRoutes from "./routes/stat.js";
import trendRoutes from "./routes/trend.js";
import screenRoutes from "./routes/screen.js";
import dispatchRoutes from "./routes/dispatch.js";
import lowcodeRoutes from "./routes/lowcode.js";
import panoRoutes from "./routes/pano.js";
import geoRoutes from "./routes/geo.js";
import twinSceneRoutes from "./routes/twinScene.js";
import { startLiveSimulator } from "./libs/liveSimulator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  // 上传文件静态托管
  app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

  // 统一响应 → 鉴权 → 操作日志
  app.use(responseMiddleware);
  app.use(authMiddleware);
  app.use(accessLogMiddleware);

  // 健康检查
  app.get("/health", (req, res) => res.ok({ status: "up", time: Date.now() }));

  // 业务路由（后续模块在此追加）
  app.use(authRoutes);
  app.use(menuRoutes);
  app.use(dictRoutes);
  app.use(systemRoutes);
  app.use(orgRoutes);
  app.use(businessRoutes);
  app.use(arrangeRoutes);
  app.use(equipmentRoutes);
  app.use(warningRoutes);
  app.use(statRoutes);
  app.use(trendRoutes);
  app.use(screenRoutes);
  app.use(dispatchRoutes);
  app.use(lowcodeRoutes);
  app.use(panoRoutes);
  app.use(geoRoutes);
  app.use(twinSceneRoutes);

  // 404
  app.use((req, res) => res.fail(404, "接口不存在"));

  // 全局错误
  app.use(errorMiddleware);

  return app;
}
