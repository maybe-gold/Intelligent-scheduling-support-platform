import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

// 访问痕迹审计（隐蔽入口）：前端进入系统时上报一次（POST /visit/track），
// 数据落 sys_visit；分页查询仅 ADMIN 角色可用（其他角色 403）。
const router = Router();

const regionCache = new Map(); // ip → 归属地（进程内缓存，避免重复外呼）

function isPrivateIp(ip) {
  return (
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ||
    ip === "::1" ||
    /^fc00:/i.test(ip) ||
    /^fe80:/i.test(ip)
  );
}

/** IP → 归属地（国内/国外/内网）；解析失败兜底"未知"，失败结果不缓存 */
async function resolveRegion(ip) {
  if (!ip) return "未知";
  if (regionCache.has(ip)) return regionCache.get(ip);
  if (isPrivateIp(ip)) {
    regionCache.set(ip, "内网");
    return "内网";
  }
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN&fields=status,country,regionName,city`,
      { signal: AbortSignal.timeout(2500) }
    );
    const d = await res.json();
    if (d.status !== "success") throw new Error(d.message || "lookup failed");
    const region = [d.country, d.regionName, d.city].filter(Boolean).join(" ");
    regionCache.set(ip, region || "未知");
    return region || "未知";
  } catch {
    return "未知"; // 失败不缓存：下次访问重新解析
  }
}

function clientIp(req) {
  const xf = (req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const xr = (req.headers["x-real-ip"] || "").trim();
  return (xf || xr || req.ip || "").replace(/^::ffff:/, "");
}

/** 访问上报：前端 AppMain 挂载时调用一次（重复上报仅多一行痕迹） */
router.post("/visit/track", async (req, res, next) => {
  try {
    const ip = clientIp(req);
    const region = await resolveRegion(ip);
    const ua = (req.headers["user-agent"] || "").slice(0, 200);
    await execute(
      `INSERT INTO sys_visit (ip, region, user_name, path, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [
        ip,
        region,
        req.user?.username || "anonymous",
        (req.body?.path || "/").slice(0, 240),
        ua,
      ]
    );
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 分页查询（仅 ADMIN）：支持 操作人 / IP / 地域 过滤 */
router.get("/visit/page", async (req, res, next) => {
  try {
    if (!(await isAdmin(req))) return res.fail(403, "无权限访问");
    const { user_name, ip, region, page = 1, size = 20 } = req.query;
    let sql = `SELECT id, ip, region, user_name, path, user_agent, created_at
                 FROM sys_visit WHERE 1=1`;
    const params = [];
    if (user_name) {
      sql += ` AND user_name LIKE ?`;
      params.push(`%${user_name}%`);
    }
    if (ip) {
      sql += ` AND ip LIKE ?`;
      params.push(`%${ip}%`);
    }
    if (region) {
      sql += ` AND region LIKE ?`;
      params.push(`%${region}%`);
    }
    sql += ` ORDER BY id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) {
    next(e);
  }
});

/** 清理 90 天前的过期痕迹（仅 ADMIN，可挂定时任务） */
router.post("/visit/prune", async (req, res, next) => {
  try {
    if (!(await isAdmin(req))) return res.fail(403, "无权限访问");
    const r = await execute(
      `DELETE FROM sys_visit WHERE created_at < DATE_SUB(NOW(), INTERVAL 90 DAY)`
    );
    res.ok({ deleted: r.affectedRows });
  } catch (e) {
    next(e);
  }
});

async function isAdmin(req) {
  const rows = await query(
    `SELECT r.code FROM sys_role r
       JOIN sys_user_role ur ON ur.role_id = r.id
      WHERE ur.user_id = ?`,
    [req.user.userId]
  );
  return rows.some((r) => r.code === "ADMIN");
}

export default router;
