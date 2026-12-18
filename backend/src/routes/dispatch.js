import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================== 调度任务 ==================
router.get("/task/page", async (req, res, next) => {
  try {
    const { title, status, task_type, port_code, page = 1, size = 20 } = req.query;
    let sql = `SELECT t.*, p.name AS port_name FROM disp_task t
                 LEFT JOIN sys_port p ON p.code = t.port_code WHERE 1=1`;
    const params = [];
    if (title) { sql += ` AND t.title LIKE ?`; params.push(`%${title}%`); }
    if (status) { sql += ` AND t.status=?`; params.push(status); }
    if (task_type) { sql += ` AND t.task_type=?`; params.push(task_type); }
    if (port_code) { sql += ` AND t.port_code=?`; params.push(port_code); }
    sql += ` ORDER BY t.publish_time DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/task/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM disp_task WHERE id=?`, [req.params.id]);
    const steps = await query(`SELECT * FROM disp_task_step WHERE task_id=? ORDER BY id`, [req.params.id]);
    res.ok({ ...rows[0], steps });
  } catch (e) { next(e); }
});
router.post("/task", async (req, res, next) => {
  try {
    const t = req.body || {};
    const r = await execute(
      `INSERT INTO disp_task (title, task_type, content, port_code, publisher, publish_time, expect_time, dept, receivers, status)
       VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?)`,
      [t.title, t.task_type || "调度任务", t.content || null, t.port_code || null,
       req.user?.username || "admin", t.expect_time || null, t.dept || null, t.receivers || null, t.status || "published"]
    );
    // 站内消息：任务下发进当前登录用户的消息中心（暂不区分权限角色）
    await execute(
      `INSERT INTO sys_message (user_id, title, content, msg_type) VALUES (?, ?, ?, 'TASK')`,
      [req.user.userId, `任务下发：${t.title || "调度任务"}`,
       `责任部门：${t.dept || "—"}${t.content ? `｜${t.content}` : ""}`]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/task", async (req, res, next) => {
  try {
    const t = req.body || {};
    await execute(
      `UPDATE disp_task SET title=?, task_type=?, content=?, port_code=?, expect_time=?, dept=?, receivers=?, status=? WHERE id=?`,
      [t.title, t.task_type || "调度任务", t.content || null, t.port_code || null,
       t.expect_time || null, t.dept || null, t.receivers || null, t.status || "published", t.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.post("/task/batchDelete", async (req, res, next) => {
  try {
    const { ids = [] } = req.body || {};
    if (!ids.length) return res.fail(500, "请选择要删除的任务");
    await execute(`DELETE FROM disp_task_step WHERE task_id IN (${ids.map(() => "?").join(",")})`, ids);
    await execute(`DELETE FROM disp_task WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/task/userTaskDelete/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM disp_task_step WHERE task_id=?`, [req.params.id]);
    await execute(`DELETE FROM disp_task WHERE id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

// 任务流程步骤
router.post("/task/:id/steps", async (req, res, next) => {
  try {
    const { step_name, handler, note } = req.body || {};
    const r = await execute(
      `INSERT INTO disp_task_step (task_id, step_name, handler, note) VALUES (?, ?, ?, ?)`,
      [req.params.id, step_name, handler || null, note || null]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/task/steps/:stepId", async (req, res, next) => {
  try {
    const { result, handle_time } = req.body || {};
    await execute(
      `UPDATE disp_task_step SET result=?, handle_time=? WHERE id=?`,
      [result || null, handle_time || null, req.params.stepId]);
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/task/steps/:stepId", async (req, res, next) => {
  try { await execute(`DELETE FROM disp_task_step WHERE id=?`, [req.params.stepId]); res.ok(true); }
  catch (e) { next(e); }
});

// ================== 任务统计（看板） ==================
router.get("/taskStat/count", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT COUNT(*) total,
              SUM(status='published') published,
              SUM(status='pending') pending,
              SUM(status='done') done
         FROM disp_task`);
    res.ok(rows[0] || {});
  } catch (e) { next(e); }
});
router.get("/taskStat/groupByOrg", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT IFNULL(p.name, t.port_code) AS port, t.status, COUNT(*) c
         FROM disp_task t LEFT JOIN sys_port p ON p.code = t.port_code
        GROUP BY t.port_code, t.status`);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/taskStat/status", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT status, COUNT(*) c FROM disp_task GROUP BY status`));
  } catch (e) { next(e); }
});
router.get("/taskStat/underway", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT t.id, t.title, t.task_type, t.port_code, p.name AS port_name, t.status,
              t.publish_time, t.expect_time, t.dept
         FROM disp_task t LEFT JOIN sys_port p ON p.code = t.port_code
        WHERE t.status != 'done' ORDER BY t.publish_time DESC LIMIT 20`));
  } catch (e) { next(e); }
});
router.get("/taskStat/rate", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT DATE(publish_time) d, COUNT(*) published,
              SUM(status='done') done
         FROM disp_task
        WHERE publish_time >= DATE_SUB(NOW(), INTERVAL 14 DAY)
        GROUP BY DATE(publish_time) ORDER BY d`);
    res.ok(rows);
  } catch (e) { next(e); }
});

// ================== 今日预警（顶栏铃铛 + 排班看板） ==================
router.get("/monitoringTask/todayWarnings", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT w.title, w.content, w.warn_level, w.warn_time, p.name AS port_name
         FROM warn_task w LEFT JOIN sys_port p ON p.code = w.port_code
        ORDER BY w.warn_time DESC LIMIT 10`));
  } catch (e) { next(e); }
});

router.get("/notice/count", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT COUNT(*) c FROM disp_task WHERE status != 'done'`);
    res.ok(rows[0]?.c || 0);
  } catch (e) { next(e); }
});

// ================== 站内消息（顶栏消息中心，已读/未读） ==================
/** 当前用户的消息列表（最近 50 条）+ 未读数 */
router.get("/message/list", async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, title, content, msg_type, is_read, created_at
         FROM sys_message WHERE user_id = ?
        ORDER BY id DESC LIMIT 50`, [req.user.userId]);
    const unread = await query(
      `SELECT COUNT(*) c FROM sys_message WHERE user_id = ? AND is_read = 0`,
      [req.user.userId]);
    res.ok({ list, unread: unread[0]?.c || 0 });
  } catch (e) { next(e); }
});

/** 标记单条已读（仅能操作自己的消息） */
router.post("/message/read", async (req, res, next) => {
  try {
    const { id } = req.body || {};
    await execute(
      `UPDATE sys_message SET is_read = 1 WHERE id = ? AND user_id = ?`,
      [id, req.user.userId]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 全部已读 */
router.post("/message/readAll", async (req, res, next) => {
  try {
    await execute(
      `UPDATE sys_message SET is_read = 1 WHERE user_id = ?`, [req.user.userId]);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================== 排班调度看板 ==================
router.get("/shiftBoard/summary", async (req, res, next) => {
  try {
    const today = await query(
      `SELECT COUNT(*) c FROM sch_schedule WHERE sch_date = CURDATE() AND status='approved'`);
    const pending = await query(
      `SELECT COUNT(*) c FROM sch_schedule WHERE status='pending'`);
    const warn = await query(
      `SELECT SUM(level='RED') red, SUM(level='YELLOW') yellow, COUNT(*) total,
              SUM(status='未处理') unhandled
         FROM warn_record WHERE warn_time >= CURDATE()`);
    const tasks = await query(
      `SELECT COUNT(*) c FROM disp_task WHERE status != 'done'`);
    res.ok({
      onDuty: today[0]?.c || 0,
      pendingAudit: pending[0]?.c || 0,
      warnToday: { red: warn[0]?.red || 0, yellow: warn[0]?.yellow || 0, total: warn[0]?.total || 0, unhandled: warn[0]?.unhandled || 0 },
      ongoingTasks: tasks[0]?.c || 0
    });
  } catch (e) { next(e); }
});
router.get("/shiftBoard/todayList", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT sc.sch_date, sc.status, p.name AS person_name, o.name AS org_name,
              sh.name AS shift_name, po.name AS post_name
         FROM sch_schedule sc
         LEFT JOIN sch_person p ON p.id = sc.person_id
         LEFT JOIN sch_org o ON o.id = sc.org_id
         LEFT JOIN sch_shift sh ON sh.id = sc.shift_id
         LEFT JOIN sch_post po ON po.id = sc.post_id
        WHERE sc.sch_date = CURDATE() AND sc.status='approved'
        ORDER BY sh.id LIMIT 30`));
  } catch (e) { next(e); }
});

// ================== 调度决策协同 ==================
router.get("/dispDecision/page", async (req, res, next) => {
  try {
    const { title, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM disp_decision WHERE 1=1`;
    const params = [];
    if (title) { sql += ` AND title LIKE ?`; params.push(`%${title}%`); }
    sql += ` ORDER BY id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/dispDecision", async (req, res, next) => {
  try {
    const d = req.body || {};
    const r = await execute(
      `INSERT INTO disp_decision (title, mode, content, ports, created_by) VALUES (?, ?, ?, ?, ?)`,
      [d.title, d.mode || "协同会商", d.content || null, d.ports || null, req.user?.username || "admin"]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/dispDecision/:id", async (req, res, next) => {
  try {
    const d = req.body || {};
    await execute(
      `UPDATE disp_decision SET title=?, mode=?, content=?, ports=? WHERE id=?`,
      [d.title, d.mode || "协同会商", d.content || null, d.ports || null, req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/dispDecision/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM disp_decision WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================== 调度数据管理（文件库） ==================
router.get("/file/page", async (req, res, next) => {
  try {
    const { name, type, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM disp_file WHERE type != 'TEMPLATE' AND 1=1`;
    const params = [];
    if (name) { sql += ` AND name LIKE ?`; params.push(`%${name}%`); }
    if (type) { sql += ` AND type=?`; params.push(type); }
    sql += ` ORDER BY id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/files/upload", async (req, res, next) => {
  try {
    const f = req.body || {};
    const r = await execute(
      `INSERT INTO disp_file (name, type, url, size, uploader) VALUES (?, ?, ?, ?, ?)`,
      [f.name, f.type || "文档", f.url || "", f.size || 0, req.user?.username || "admin"]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.get("/files/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM disp_file WHERE id=?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});
router.delete("/files/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM disp_file WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================== 会议（模拟） ==================
router.get("/meeting/upcoming", async (req, res, next) => {
  try {
    res.ok(await query(
      `SELECT * FROM disp_meeting ORDER BY start_time DESC LIMIT 20`));
  } catch (e) { next(e); }
});
router.post("/meeting", async (req, res, next) => {
  try {
    const m = req.body || {};
    const room = "SPD-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    const r = await execute(
      `INSERT INTO disp_meeting (room, topic, start_time, duration, attendees, meeting_type)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [room, m.topic || "调度会商", m.start_time || null, m.duration || 30, m.attendees || null, m.meeting_type || "INSTANT_MEETING"]);
    res.ok({ id: r.insertId, room });
  } catch (e) { next(e); }
});
router.post("/meeting/participants", async (req, res, next) => {
  try { res.ok(true); } catch (e) { next(e); }
});

export default router;
