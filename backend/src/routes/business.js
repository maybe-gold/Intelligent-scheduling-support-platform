import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================= 基础对象 =================
router.get("/baseObjects/page", async (req, res, next) => {
  try {
    const { obj_type, obj_name, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM biz_basic_object WHERE 1=1`;
    const params = [];
    if (obj_type) { sql += ` AND obj_type=?`; params.push(obj_type); }
    if (obj_name) { sql += ` AND obj_name LIKE ?`; params.push(`%${obj_name}%`); }
    sql += ` ORDER BY id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/baseObjects/list", async (req, res, next) => {
  try { res.ok(await query(`SELECT * FROM biz_basic_object ORDER BY id`)); }
  catch (e) { next(e); }
});
router.post("/baseObjects", async (req, res, next) => {
  try {
    const { obj_type, obj_name, description } = req.body || {};
    const r = await execute(
      `INSERT INTO biz_basic_object (obj_type, obj_name, description) VALUES (?, ?, ?)`,
      [obj_type || null, obj_name, description || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/baseObjects/:id", async (req, res, next) => {
  try {
    const { obj_type, obj_name, description } = req.body || {};
    await execute(
      `UPDATE biz_basic_object SET obj_type=?, obj_name=?, description=? WHERE id=?`,
      [obj_type || null, obj_name, description || null, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/baseObjects/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM biz_basic_object WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 业务数据采集 =================
router.get("/businessData/page", async (req, res, next) => {
  try {
    const { data_type, data_name, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM biz_data_collect WHERE 1=1`;
    const params = [];
    if (data_type) { sql += ` AND data_type=?`; params.push(data_type); }
    if (data_name) { sql += ` AND data_name LIKE ?`; params.push(`%${data_name}%`); }
    sql += ` ORDER BY id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/businessData", async (req, res, next) => {
  try {
    const { object_id, data_type, data_name, status = 1 } = req.body || {};
    const r = await execute(
      `INSERT INTO biz_data_collect (object_id, data_type, data_name, status) VALUES (?, ?, ?, ?)`,
      [object_id || null, data_type || null, data_name, status]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/businessData", async (req, res, next) => {
  try {
    const { id, object_id, data_type, data_name, status } = req.body || {};
    await execute(
      `UPDATE biz_data_collect SET object_id=?, data_type=?, data_name=?, status=? WHERE id=?`,
      [object_id || null, data_type || null, data_name, status, id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/businessData/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM biz_data_collect WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 动态字段（查看数据采集对象信息） =================
router.get("/fieldRelation", async (req, res, next) => {
  try {
    const fields = await query(`SELECT * FROM biz_dynamic_field ORDER BY type_code, sort`);
    const objects = await query(`SELECT * FROM biz_basic_object ORDER BY id`);
    const byType = {};
    fields.forEach((f) => {
      (byType[f.type_code] = byType[f.type_code] || []).push(f);
    });
    const list = objects.map((o) => ({
      objId: o.id,
      objType: o.obj_type,
      objName: o.obj_name,
      description: o.description,
      fields: byType[o.obj_type] || []
    }));
    res.ok(list);
  } catch (e) { next(e); }
});

// ================= 统一编码规则 =================
router.get("/unifyCodeRules/page", async (req, res, next) => {
  try {
    const { rule_name, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM biz_coding_rule WHERE 1=1`;
    const params = [];
    if (rule_name) { sql += ` AND rule_name LIKE ?`; params.push(`%${rule_name}%`); }
    sql += ` ORDER BY id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/unifyCodeRules", async (req, res, next) => {
  try {
    const { rule_name, rule_std, example } = req.body || {};
    const r = await execute(
      `INSERT INTO biz_coding_rule (rule_name, rule_std, example) VALUES (?, ?, ?)`,
      [rule_name, rule_std || null, example || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/unifyCodeRules/:id", async (req, res, next) => {
  try {
    const { rule_name, rule_std, example } = req.body || {};
    await execute(
      `UPDATE biz_coding_rule SET rule_name=?, rule_std=?, example=? WHERE id=?`,
      [rule_name, rule_std || null, example || null, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/unifyCodeRules/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM biz_coding_rule WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 卡口配置 =================
router.get("/gatInfos/page", async (req, res, next) => {
  try {
    const { port_code, name, page = 1, size = 20 } = req.query;
    let sql = `SELECT b.*, c.name AS channel_name, c.code AS channel_code, y.name AS yard_name, p.name AS port_name
                 FROM biz_bayonet b
                 LEFT JOIN biz_channel c ON c.id = b.channel_id
                 LEFT JOIN biz_yard y ON y.id = b.yard_id
                 LEFT JOIN sys_port p ON p.code = c.port_code
                WHERE 1=1`;
    const params = [];
    if (port_code) { sql += ` AND c.port_code=?`; params.push(port_code); }
    if (name) { sql += ` AND b.name LIKE ?`; params.push(`%${name}%`); }
    sql += ` ORDER BY b.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.post("/gatInfos", async (req, res, next) => {
  try {
    const { customs_code, name, channel_id, ie_flag, in_out_type, yard_id } = req.body || {};
    const r = await execute(
      `INSERT INTO biz_bayonet (customs_code, name, channel_id, ie_flag, in_out_type, yard_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [customs_code, name, channel_id, ie_flag || "I", in_out_type || "进场", yard_id || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/gatInfos/:id", async (req, res, next) => {
  try {
    const { customs_code, name, channel_id, ie_flag, in_out_type, yard_id } = req.body || {};
    await execute(
      `UPDATE biz_bayonet SET customs_code=?, name=?, channel_id=?, ie_flag=?, in_out_type=?, yard_id=? WHERE id=?`,
      [customs_code, name, channel_id, ie_flag || "I", in_out_type || "进场", yard_id || null, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/gatInfos/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM biz_bayonet WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

/** 卡口新增/编辑用：通道级联（含所属口岸名） */
router.get("/gatInfos/channels", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.id, c.code, c.name, c.port_code, p.name AS port_name
         FROM biz_channel c LEFT JOIN sys_port p ON p.code = c.port_code ORDER BY c.code`);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/gatInfos/yards", async (req, res, next) => {
  try { res.ok(await query(`SELECT id, code, name, port_code FROM biz_yard ORDER BY id`)); }
  catch (e) { next(e); }
});

// ================= 放行记录（只读查询） =================
router.get("/releaseRecords/page", async (req, res, next) => {
  try {
    const { port_code, plate_no, start_date, end_date, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM biz_release_record WHERE 1=1`;
    const params = [];
    if (port_code) { sql += ` AND port_code=?`; params.push(port_code); }
    if (plate_no) { sql += ` AND plate_no LIKE ?`; params.push(`%${plate_no}%`); }
    if (start_date) { sql += ` AND release_time >= ?`; params.push(start_date); }
    if (end_date) { sql += ` AND release_time < DATE_ADD(?, INTERVAL 1 DAY)`; params.push(end_date); }
    sql += ` ORDER BY release_time DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

export default router;
