import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================== 设备监控预警大屏 /deviceMonitorForewarns/* ==================

router.get("/deviceMonitorForewarns/deviceTypeStatSummary", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT device_type, COUNT(*) total,
              SUM(status='RUNNING') running,
              SUM(status='FAULT') fault,
              SUM(status='IDLE') idle
         FROM eq_device GROUP BY device_type`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/deviceMonitorForewarns/percentage", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT ROUND(SUM(status='RUNNING')/COUNT(*)*100,1) AS running_pct,
              ROUND(SUM(status='FAULT')/COUNT(*)*100,1) AS fault_pct,
              ROUND(SUM(status='IDLE')/COUNT(*)*100,1) AS idle_pct,
              ROUND(SUM(status='OFF')/COUNT(*)*100,1) AS off_pct,
              COUNT(*) total
         FROM eq_device`);
    res.ok(rows[0] || {});
  } catch (e) { next(e); }
});

router.get("/deviceMonitorForewarns/page", async (req, res, next) => {
  try {
    const { warn_type, level, page = 1, size = 20 } = req.query;
    let sql = `SELECT w.*, d.name AS device_name FROM eq_device_warn w
                 LEFT JOIN eq_device d ON d.id = w.device_id WHERE 1=1`;
    const params = [];
    if (warn_type) { sql += ` AND w.warn_type=?`; params.push(warn_type); }
    if (level) { sql += ` AND w.level=?`; params.push(level); }
    sql += ` ORDER BY w.warn_time DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

router.get("/deviceMonitorForewarns/trend", async (req, res, next) => {
  try {
    const { days = 14 } = req.query;
    const rows = await query(
      `SELECT DATE(warn_time) d, COUNT(*) c,
              SUM(level='RED') red, SUM(level='YELLOW') yellow
         FROM eq_device_warn
        WHERE warn_time >= DATE_SUB(NOW(), INTERVAL ? DAY)
        GROUP BY DATE(warn_time) ORDER BY d`, [Number(days)]);
    res.ok(rows);
  } catch (e) { next(e); }
});

// ================== 设备看板 /deviceStat/* ==================

router.get("/deviceStat/type", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT device_type, COUNT(*) c FROM eq_device GROUP BY device_type`));
  } catch (e) { next(e); }
});
router.get("/deviceStat/status", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT status, COUNT(*) c FROM eq_device GROUP BY status`));
  } catch (e) { next(e); }
});
router.get("/deviceStat/count", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT COUNT(*) total, SUM(status='RUNNING') running, SUM(status='FAULT') fault,
              SUM(status='IDLE') idle, SUM(status='OFF') off FROM eq_device`);
    res.ok(rows[0] || {});
  } catch (e) { next(e); }
});
router.get("/deviceStat/countByOrg", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT IFNULL(p.name, d.port_code) AS port, d.status, COUNT(*) c
         FROM eq_device d LEFT JOIN sys_port p ON p.code = d.port_code
        GROUP BY d.port_code, d.status`);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/deviceStat/detail", async (req, res, next) => {
  try {
    const { port_code, status, page = 1, size = 20 } = req.query;
    let sql = `SELECT d.*, p.name AS port_name FROM eq_device d
                 LEFT JOIN sys_port p ON p.code = d.port_code WHERE 1=1`;
    const params = [];
    if (port_code) { sql += ` AND d.port_code=?`; params.push(port_code); }
    if (status) { sql += ` AND d.status=?`; params.push(status); }
    sql += ` ORDER BY d.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

// ================== 调度下发（短信/任务/记录） ==================

/** 发送短信（演示：写 disp_message） */
router.post("/sms/send", async (req, res, next) => {
  try {
    const { organization, name, mobiles = [], content } = req.body || {};
    await execute(
      `INSERT INTO disp_message (dispatch_type, dispatch_content, sender_type, dispatch_time)
       VALUES ('SMS', ?, 'USER', NOW())`,
      [`向${name || organization || "相关企业"}发送短信（${(mobiles.length || 3)} 个号码）：${content || ""}`]);
    res.ok({ sent: mobiles.length || 3 });
  } catch (e) { next(e); }
});

/** 企业联系人列表 */
router.get("/company/list", async (req, res, next) => {
  try {
    res.ok([
      { name: "星枢物流 A 公司", phone: "13900001111" },
      { name: "星枢互市合作社", phone: "13900002222" },
      { name: "云岭边贸集团", phone: "13900003333" },
      { name: "青崖货运代理", phone: "13900004444" },
      { name: "望川进出口公司", phone: "13900005555" }
    ]);
  } catch (e) { next(e); }
});

/** 调度指令记录 */
router.post("/dispatchRecord", async (req, res, next) => {
  try {
    const { type, content } = req.body || {};
    await execute(
      `INSERT INTO disp_message (dispatch_type, dispatch_content, sender_type, dispatch_time)
       VALUES (?, ?, 'USER', NOW())`, [type || "NOTICE", content || ""]);
    // 站内消息：一键通知进当前登录用户的消息中心（暂不区分权限角色）
    if ((type || "NOTICE") === "NOTICE") {
      await execute(
        `INSERT INTO sys_message (user_id, title, content, msg_type) VALUES (?, ?, ?, 'NOTICE')`,
        [req.user.userId, "一键通知 / 通关优化建议", content || ""]);
    }
    res.ok(true);
  } catch (e) { next(e); }
});
router.get("/dispatchRecord/page", async (req, res, next) => {
  try {
    const { page = 1, size = 20 } = req.query;
    res.ok(await queryPage(
      `SELECT id, dispatch_type, dispatch_content AS content, dispatch_time, sender_type
         FROM disp_message ORDER BY id DESC`, [], page, size));
  } catch (e) { next(e); }
});
router.delete("/dispatchRecord/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM disp_message WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

/** 报送模板（存 disp_file 目录约定 type=TEMPLATE） */
router.get("/contractTemplate", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT id, name AS title, type AS category, url AS content, created_at
         FROM disp_file WHERE type = 'TEMPLATE' ORDER BY id DESC`));
  } catch (e) { next(e); }
});
router.post("/contractTemplate", async (req, res, next) => {
  try {
    const { title, category = "通用模板", content } = req.body || {};
    const r = await execute(
      `INSERT INTO disp_file (name, type, url, size, uploader) VALUES (?, 'TEMPLATE', ?, 0, ?)`,
      [title, content || "", req.user?.username || "admin"]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/contractTemplate/:id", async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    await execute(`UPDATE disp_file SET name=?, url=? WHERE id=?`,
      [title, content || "", req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 报送落库（写 disp_message 供大屏滚动 + 站内消息给当前登录用户） */
router.post("/report/send", async (req, res, next) => {
  try {
    const { title, content, targets = [] } = req.body || {};
    await execute(
      `INSERT INTO disp_message (dispatch_type, dispatch_content, sender_type, dispatch_time)
       VALUES ('NOTICE', ?, 'USER', NOW())`,
      [`【报送】${title}：${(content || "").replace(/<[^>]+>/g, "").slice(0, 200)} → 接收：${targets.join("、") || "相关单位"}`]);
    // 站内消息：报送回执进当前登录用户的消息中心（未读）
    await execute(
      `INSERT INTO sys_message (user_id, title, content, msg_type)
       VALUES (?, ?, ?, 'REPORT')`,
      [req.user.userId,
       `报送成功：${title}`,
       `报告已报送至 ${targets.join("、") || "相关单位"}：${(content || "").replace(/<[^>]+>/g, "").slice(0, 150)}`]);
    res.ok(true);
  } catch (e) { next(e); }
});

export default router;
