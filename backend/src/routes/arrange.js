import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================= 排班机构 =================
router.get("/orgLeader/page", async (req, res, next) => {
  try {
    const { name, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM sch_org WHERE 1=1`;
    const params = [];
    if (name) { sql += ` AND name LIKE ?`; params.push(`%${name}%`); }
    sql += ` ORDER BY id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/orgLeader", async (req, res, next) => {
  try {
    const { name, code, port_code } = req.body || {};
    const r = await execute(
      `INSERT INTO sch_org (name, code, port_code) VALUES (?, ?, ?)`,
      [name, code || null, port_code || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/orgLeader/:id", async (req, res, next) => {
  try {
    const { name, code, port_code } = req.body || {};
    await execute(`UPDATE sch_org SET name=?, code=?, port_code=? WHERE id=?`,
      [name, code || null, port_code || null, req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/orgLeader/:id", async (req, res, next) => {
  try {
    const persons = await query(`SELECT id FROM sch_person WHERE org_id=?`, [req.params.id]);
    if (persons.length) return res.fail(500, "该机构下存在人员，无法删除");
    await execute(`DELETE FROM sch_org WHERE id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 排班人员 =================
router.get("/scheduleStaff/page", async (req, res, next) => {
  try {
    const { name, org_id, page = 1, size = 20 } = req.query;
    let sql = `SELECT s.*, o.name AS org_name, p.name AS post_name
                 FROM sch_person s
                 LEFT JOIN sch_org o ON o.id = s.org_id
                 LEFT JOIN sch_post p ON p.id = s.post_id
                WHERE 1=1`;
    const params = [];
    if (name) { sql += ` AND s.name LIKE ?`; params.push(`%${name}%`); }
    if (org_id) { sql += ` AND s.org_id=?`; params.push(org_id); }
    sql += ` ORDER BY s.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/scheduleStaff", async (req, res, next) => {
  try {
    const { name, org_id, post_id, sex, phone, port_code } = req.body || {};
    const r = await execute(
      `INSERT INTO sch_person (name, org_id, post_id, sex, phone, port_code) VALUES (?, ?, ?, ?, ?, ?)`,
      [name, org_id || null, post_id || null, sex ?? 1, phone || null, port_code || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/scheduleStaff/:id", async (req, res, next) => {
  try {
    const { name, org_id, post_id, sex, phone, port_code } = req.body || {};
    await execute(
      `UPDATE sch_person SET name=?, org_id=?, post_id=?, sex=?, phone=?, port_code=? WHERE id=?`,
      [name, org_id || null, post_id || null, sex ?? 1, phone || null, port_code || null, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/scheduleStaff/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM sch_schedule WHERE person_id=?`, [req.params.id]);
    await execute(`DELETE FROM sch_person WHERE id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 班次/岗位（下拉） =================
router.get("/schedule/shifts", async (req, res, next) => {
  try { res.ok(await query(`SELECT * FROM sch_shift ORDER BY id`)); }
  catch (e) { next(e); }
});
router.get("/schedule/posts", async (req, res, next) => {
  try { res.ok(await query(`SELECT * FROM sch_post ORDER BY id`)); }
  catch (e) { next(e); }
});
router.get("/schedule/orgs", async (req, res, next) => {
  try { res.ok(await query(`SELECT * FROM sch_org ORDER BY id`)); }
  catch (e) { next(e); }
});
router.get("/schedule/scheduleStaff", async (req, res, next) => {
  try { res.ok(await query(`SELECT id, name, org_id FROM sch_person ORDER BY id`)); }
  catch (e) { next(e); }
});

// ================= 排班计划 =================
/** 日历视图：返回指定月份每天的排班 */
router.get("/schedule/calendar", async (req, res, next) => {
  try {
    const { month } = req.query; // YYYY-MM
    const rows = await query(
      `SELECT sc.id, sc.sch_date, sc.status, sc.shift_id, sc.person_id,
              p.name AS person_name, o.name AS org_name, sh.name AS shift_name, sh.color AS shift_color,
              po.name AS post_name
         FROM sch_schedule sc
         LEFT JOIN sch_person p ON p.id = sc.person_id
         LEFT JOIN sch_org o ON o.id = sc.org_id
         LEFT JOIN sch_shift sh ON sh.id = sc.shift_id
         LEFT JOIN sch_post po ON po.id = sc.post_id
        WHERE DATE_FORMAT(sc.sch_date, '%Y-%m') = ?
        ORDER BY sc.sch_date, sh.id`, [month]);
    // 按日期分组
    const byDate = {};
    rows.forEach((r) => {
      (byDate[r.sch_date] = byDate[r.sch_date] || []).push(r);
    });
    res.ok(byDate);
  } catch (e) { next(e); }
});

/** 排班分页 */
router.get("/schedule/page", async (req, res, next) => {
  try {
    const { status, person_name, month, page = 1, size = 20 } = req.query;
    let sql = `SELECT sc.*, p.name AS person_name, o.name AS org_name, sh.name AS shift_name,
                      sh.color AS shift_color, po.name AS post_name
                 FROM sch_schedule sc
                 LEFT JOIN sch_person p ON p.id = sc.person_id
                 LEFT JOIN sch_org o ON o.id = sc.org_id
                 LEFT JOIN sch_shift sh ON sh.id = sc.shift_id
                 LEFT JOIN sch_post po ON po.id = sc.post_id
                WHERE 1=1`;
    const params = [];
    if (status) { sql += ` AND sc.status=?`; params.push(status); }
    if (person_name) { sql += ` AND p.name LIKE ?`; params.push(`%${person_name}%`); }
    if (month) { sql += ` AND DATE_FORMAT(sc.sch_date,'%Y-%m')=?`; params.push(month); }
    sql += ` ORDER BY sc.sch_date DESC, sc.id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

router.post("/schedule", async (req, res, next) => {
  try {
    const { sch_date, person_id, org_id, shift_id, post_id, port_code } = req.body || {};
    const r = await execute(
      `INSERT INTO sch_schedule (sch_date, person_id, org_id, shift_id, post_id, port_code, status)
       VALUES (?, ?, ?, ?, ?, ?, 'draft')`,
      [sch_date, person_id, org_id || null, shift_id || null, post_id || null, port_code || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/schedule", async (req, res, next) => {
  try {
    const { id, sch_date, person_id, org_id, shift_id, post_id, port_code } = req.body || {};
    await execute(
      `UPDATE sch_schedule SET sch_date=?, person_id=?, org_id=?, shift_id=?, post_id=?, port_code=? WHERE id=?`,
      [sch_date, person_id, org_id || null, shift_id || null, post_id || null, port_code || null, id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/schedule/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM sch_schedule WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

/** 批量排班：日期区间 + 班次 + 人员列表 */
router.post("/schedule/batchSchedule", async (req, res, next) => {
  try {
    const { start_date, end_date, shift_id, person_ids = [], org_id, post_id, port_code } = req.body || {};
    if (!start_date || !end_date || !person_ids.length) {
      return res.fail(500, "请选择日期区间和人员");
    }
    const start = new Date(start_date);
    const end = new Date(end_date);
    if (start > end) return res.fail(500, "日期区间无效");
    let count = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const ds = d.toISOString().slice(0, 10);
      for (const pid of person_ids) {
        const exist = await query(
          `SELECT id FROM sch_schedule WHERE sch_date=? AND person_id=?`, [ds, pid]);
        if (exist.length) continue; // 已排班的不覆盖
        await execute(
          `INSERT INTO sch_schedule (sch_date, person_id, org_id, shift_id, post_id, port_code, status)
           VALUES (?, ?, ?, ?, ?, ?, 'draft')`,
          [ds, pid, org_id || null, shift_id || null, post_id || null, port_code || null]);
        count++;
      }
    }
    res.ok({ count });
  } catch (e) { next(e); }
});

/** 提交审核（勾选 draft → pending） */
router.put("/schedule/submitAudit", async (req, res, next) => {
  try {
    const { ids = [] } = req.body || {};
    if (!ids.length) return res.fail(500, "请勾选要提审的排班");
    await execute(
      `UPDATE sch_schedule SET status='pending' WHERE id IN (${ids.map(() => "?").join(",")}) AND status='draft'`, ids);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 排班审核 =================
router.get("/schedule/check/page", async (req, res, next) => {
  try {
    const { person_name, month, page = 1, size = 20 } = req.query;
    let sql = `SELECT sc.*, p.name AS person_name, o.name AS org_name, sh.name AS shift_name, po.name AS post_name
                 FROM sch_schedule sc
                 LEFT JOIN sch_person p ON p.id = sc.person_id
                 LEFT JOIN sch_org o ON o.id = sc.org_id
                 LEFT JOIN sch_shift sh ON sh.id = sc.shift_id
                 LEFT JOIN sch_post po ON po.id = sc.post_id
                WHERE sc.status = 'pending'`;
    const params = [];
    if (person_name) { sql += ` AND p.name LIKE ?`; params.push(`%${person_name}%`); }
    if (month) { sql += ` AND DATE_FORMAT(sc.sch_date,'%Y-%m')=?`; params.push(month); }
    sql += ` ORDER BY sc.sch_date`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

/** 审核：passFlag true/false，body { ids, remark } */
router.put("/schedule/check/:passFlag", async (req, res, next) => {
  try {
    const pass = String(req.params.passFlag) === "true";
    const { ids = [], remark } = req.body || {};
    if (!ids.length) return res.fail(500, "请勾选要审核的排班");
    const status = pass ? "approved" : "rejected";
    await execute(
      `UPDATE sch_schedule SET status=?, audit_remark=? WHERE id IN (${ids.map(() => "?").join(",")}) AND status='pending'`,
      [status, remark || null, ...ids]);
    for (const sid of ids) {
      await execute(
        `INSERT INTO sch_audit (schedule_id, auditor, result, remark) VALUES (?, ?, ?, ?)`,
        [sid, req.user?.username || "admin", pass ? "approved" : "rejected", remark || null]);
    }
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 排班汇总 =================
router.get("/schedule/summary/page", async (req, res, next) => {
  try {
    const { month, org_id, page = 1, size = 20 } = req.query;
    let sql = `SELECT o.id AS org_id, o.name AS org_name, p.name AS post_name,
                      sc.sch_date, sh.name AS shift_name,
                      COUNT(*) AS person_count,
                      GROUP_CONCAT(p.name SEPARATOR '、') AS person_names,
                      MAX(sc.status) AS audit_status
                 FROM sch_schedule sc
                 LEFT JOIN sch_person p ON p.id = sc.person_id
                 LEFT JOIN sch_org o ON o.id = sc.org_id
                 LEFT JOIN sch_shift sh ON sh.id = sc.shift_id
                 LEFT JOIN sch_post po ON po.id = sc.post_id
                WHERE 1=1`;
    const params = [];
    if (month) { sql += ` AND DATE_FORMAT(sc.sch_date,'%Y-%m')=?`; params.push(month); }
    if (org_id) { sql += ` AND sc.org_id=?`; params.push(org_id); }
    sql += ` GROUP BY sc.sch_date, o.id, p.id, sh.id ORDER BY sc.sch_date DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

export default router;
