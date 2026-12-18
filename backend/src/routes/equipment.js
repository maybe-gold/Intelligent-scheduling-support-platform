import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================= 设备台账（AGV/吊装/检疫/汇总/系统装备） =================
router.get("/device/page", async (req, res, next) => {
  try {
    const { device_type, name, port_code, status, page = 1, size = 20 } = req.query;
    let sql = `SELECT d.*, p.name AS port_name FROM eq_device d
                 LEFT JOIN sys_port p ON p.code = d.port_code WHERE 1=1`;
    const params = [];
    if (device_type) { sql += ` AND d.device_type=?`; params.push(device_type); }
    if (name) { sql += ` AND (d.name LIKE ? OR d.code LIKE ?)`; params.push(`%${name}%`, `%${name}%`); }
    if (port_code) { sql += ` AND d.port_code=?`; params.push(port_code); }
    if (status) { sql += ` AND d.status=?`; params.push(status); }
    sql += ` ORDER BY d.sort_no, d.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/device/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM eq_device WHERE id=?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});
router.post("/device", async (req, res, next) => {
  try {
    const d = req.body || {};
    const r = await execute(
      `INSERT INTO eq_device (device_type, code, name, model, port_code, org, dept, install_site, owner, owner_phone, status, battery, idle_minutes, running_hours, task_count, sort_no)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.device_type, d.code, d.name, d.model || null, d.port_code || null, d.org || null, d.dept || null,
       d.install_site || null, d.owner || null, d.owner_phone || null, d.status || "RUNNING",
       d.battery ?? 100, d.idle_minutes ?? 0, d.running_hours ?? 0, d.task_count ?? 0, d.sort_no ?? 0]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/device/:id", async (req, res, next) => {
  try {
    const d = req.body || {};
    await execute(
      `UPDATE eq_device SET device_type=?, code=?, name=?, model=?, port_code=?, org=?, dept=?, install_site=?, owner=?, owner_phone=?, status=?, battery=?, idle_minutes=?, running_hours=?, task_count=?, sort_no=?
       WHERE id=?`,
      [d.device_type, d.code, d.name, d.model || null, d.port_code || null, d.org || null, d.dept || null,
       d.install_site || null, d.owner || null, d.owner_phone || null, d.status || "RUNNING",
       d.battery ?? 100, d.idle_minutes ?? 0, d.running_hours ?? 0, d.task_count ?? 0, d.sort_no ?? 0,
       req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.post("/device/batchDelete", async (req, res, next) => {
  try {
    const { ids = [] } = req.body || {};
    if (!ids.length) return res.fail(500, "请勾选要删除的设备");
    await execute(`DELETE FROM eq_device WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 摄像头台账 =================
router.get("/camera", async (req, res, next) => {
  try {
    const { port_code, name, pull_status, page = 1, size = 20 } = req.query;
    let sql = `SELECT c.*, p.name AS port_name FROM eq_camera c
                 LEFT JOIN sys_port p ON p.code = c.port_code WHERE 1=1`;
    const params = [];
    if (port_code) { sql += ` AND c.port_code=?`; params.push(port_code); }
    if (name) { sql += ` AND (c.name LIKE ? OR c.code LIKE ?)`; params.push(`%${name}%`, `%${name}%`); }
    if (pull_status !== undefined && pull_status !== "") { sql += ` AND c.pull_status=?`; params.push(pull_status); }
    sql += ` ORDER BY c.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/camera", async (req, res, next) => {
  try {
    const c = req.body || {};
    const r = await execute(
      `INSERT INTO eq_camera (code, name, port_code, channel_code, location, stream_url, pull_status, camera_type, model, serial_no, yard_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [c.code, c.name, c.port_code || null, c.channel_code || null, c.location || null,
       c.stream_url || null, c.pull_status ?? 1, c.camera_type || "枪机", c.model || null,
       c.serial_no || null, c.yard_id || null, c.status || "RUNNING"]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/camera/:id", async (req, res, next) => {
  try {
    const c = req.body || {};
    await execute(
      `UPDATE eq_camera SET code=?, name=?, port_code=?, channel_code=?, location=?, stream_url=?, pull_status=?, camera_type=?, model=?, serial_no=?, yard_id=?, status=?
       WHERE id=?`,
      [c.code, c.name, c.port_code || null, c.channel_code || null, c.location || null,
       c.stream_url || null, c.pull_status ?? 1, c.camera_type || "枪机", c.model || null,
       c.serial_no || null, c.yard_id || null, c.status || "RUNNING", req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/camera/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM eq_camera WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

/** 拉流/停止拉流 */
router.post("/camera/:id/pull", async (req, res, next) => {
  try {
    const { pull_status } = req.body || {};
    await execute(`UPDATE eq_camera SET pull_status=? WHERE id=?`,
      [pull_status ?? 1, req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 视频监控页：口岸→摄像头树 */
router.get("/camera/tree", async (req, res, next) => {
  try {
    const ports = await query(`SELECT code, name FROM sys_port ORDER BY design_capacity DESC`);
    const cameras = await query(`SELECT id, code, name, port_code, pull_status, status FROM eq_camera ORDER BY id`);
    res.ok(ports.map((p) => ({
      key: `p-${p.code}`,
      title: `${p.name} (${cameras.filter((c) => c.port_code === p.code).length})`,
      code: p.code,
      children: cameras
        .filter((c) => c.port_code === p.code)
        .map((c) => ({
          key: `c-${c.id}`,
          title: `${c.name}${c.pull_status ? "" : "（未拉流）"}`,
          isLeaf: true,
          cameraId: c.id,
          name: c.name,
          pull_status: c.pull_status
        }))
    })));
  } catch (e) { next(e); }
});

export default router;
