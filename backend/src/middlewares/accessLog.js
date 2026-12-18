import { execute } from "../dao/pool.js";

/**
 * 操作日志：写 sys_log（供 系统管理→运维管理 页面展示）
 * 异步落库，失败不阻断业务
 */
export function accessLogMiddleware(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    if (req.method === "GET" || req.path.startsWith("/health")) return; // 只记写操作
    const cost = Date.now() - start;
    execute(
      `INSERT INTO sys_log (user_name, module, action, method, url, ip, cost_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user?.username || "anonymous",
        req.path.split("/")[1] || "root",
        `${req.method} ${req.path}`,
        req.method,
        req.originalUrl?.slice(0, 500) || req.path,
        req.ip,
        cost
      ]
    ).catch(() => {});
  });
  next();
}
