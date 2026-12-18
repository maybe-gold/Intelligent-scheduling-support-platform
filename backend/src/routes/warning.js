import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

// ================= 预警任务 =================
router.get("/warnTask/page", async (req, res, next) => {
  try {
    const { port_code, warn_type, warn_level, status, title, page = 1, size = 20 } = req.query;
    let sql = `SELECT t.*, p.name AS port_name FROM warn_task t
                 LEFT JOIN sys_port p ON p.code = t.port_code WHERE 1=1`;
    const params = [];
    if (port_code) { sql += ` AND t.port_code=?`; params.push(port_code); }
    if (warn_type) { sql += ` AND t.warn_type=?`; params.push(warn_type); }
    if (warn_level) { sql += ` AND t.warn_level=?`; params.push(warn_level); }
    if (status) { sql += ` AND t.status=?`; params.push(status); }
    if (title) { sql += ` AND t.title LIKE ?`; params.push(`%${title}%`); }
    sql += ` ORDER BY t.warn_time DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/warnTask/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM warn_task WHERE id=?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});
router.post("/warnTask", async (req, res, next) => {
  try {
    const t = req.body || {};
    const r = await execute(
      `INSERT INTO warn_task (port_code, channel_code, title, warn_type, warn_dim, warn_level, warn_time, content, accept_unit, status, file_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.port_code || null, t.channel_code || null, t.title, t.warn_type || "TIMEOUT", t.warn_dim || "PORT",
       t.warn_level || "YELLOW", t.warn_time || null, t.content || null, t.accept_unit || null,
       t.status || "未处理", t.file_url || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/warnTask/:id", async (req, res, next) => {
  try {
    const t = req.body || {};
    await execute(
      `UPDATE warn_task SET port_code=?, channel_code=?, title=?, warn_type=?, warn_dim=?, warn_level=?, warn_time=?, content=?, accept_unit=?, status=?, file_url=?
       WHERE id=?`,
      [t.port_code || null, t.channel_code || null, t.title, t.warn_type || "TIMEOUT", t.warn_dim || "PORT",
       t.warn_level || "YELLOW", t.warn_time || null, t.content || null, t.accept_unit || null,
       t.status || "未处理", t.file_url || null, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/warnTask/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM warn_task WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 监测预警设定（warn_rule_setting） =================
router.get("/warningParam", async (req, res, next) => {
  try {
    const { name, page = 1, size = 20 } = req.query;
    let sql = `SELECT s.*, p.name AS port_name, c.name AS channel_name
                 FROM warn_rule_setting s
                 LEFT JOIN sys_port p ON p.code = s.port_code
                 LEFT JOIN biz_channel c ON c.code = s.channel_code
                WHERE 1=1`;
    const params = [];
    if (name) { sql += ` AND s.name LIKE ?`; params.push(`%${name}%`); }
    sql += ` ORDER BY s.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/warningParam/info", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM warn_rule_setting WHERE id=?`, [req.query.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});
router.post("/warningParam", async (req, res, next) => {
  try {
    const s = req.body || {};
    const r = await execute(
      `INSERT INTO warn_rule_setting (name, port_type, port_code, channel_code, yard_capacity, push_time, metrics_json, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [s.name, s.port_type || "公路", s.port_code || null, s.channel_code || null,
       s.yard_capacity ?? 200, s.push_time || "08:00:00", JSON.stringify(s.metrics || []), s.enabled ?? 1]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/warningParam", async (req, res, next) => {
  try {
    const s = req.body || {};
    await execute(
      `UPDATE warn_rule_setting SET name=?, port_type=?, port_code=?, channel_code=?, yard_capacity=?, push_time=?, metrics_json=?, enabled=?
       WHERE id=?`,
      [s.name, s.port_type || "公路", s.port_code || null, s.channel_code || null,
       s.yard_capacity ?? 200, s.push_time || "08:00:00", JSON.stringify(s.metrics || []), s.enabled ?? 1, s.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/warningParam", async (req, res, next) => {
  try {
    const { ids = [] } = req.body || {};
    if (!ids.length) return res.fail(500, "请选择要删除的设定");
    await execute(`DELETE FROM warn_rule_setting WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
    res.ok(true);
  } catch (e) { next(e); }
});

// ================= 预警指标（规则编辑器） =================
router.get("/warningIndicator/page", async (req, res, next) => {
  try {
    const { name, scope, category, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM warn_indicator WHERE 1=1`;
    const params = [];
    if (name) { sql += ` AND (name LIKE ? OR code LIKE ?)`; params.push(`%${name}%`, `%${name}%`); }
    if (scope) { sql += ` AND scope=?`; params.push(scope); }
    if (category) { sql += ` AND category=?`; params.push(category); }
    sql += ` ORDER BY id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/warningIndicator/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM warn_indicator WHERE id=?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});
router.post("/warningIndicator", async (req, res, next) => {
  try {
    const w = req.body || {};
    const r = await execute(
      `INSERT INTO warn_indicator (code, name, scope, category, level, formula, expr, where_json, template, red_threshold, yellow_threshold, unit, data_source, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [w.code, w.name, w.scope || "宏观", w.category || "时效", w.level || "YELLOW",
       w.formula || null, w.expr || null, JSON.stringify(w.conditions || []), w.template || null,
       w.red_threshold ?? null, w.yellow_threshold ?? null, w.unit || "", w.data_source || "biz_vehicle_pass", w.status ?? 1]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/warningIndicator/:id", async (req, res, next) => {
  try {
    const w = req.body || {};
    await execute(
      `UPDATE warn_indicator SET code=?, name=?, scope=?, category=?, level=?, formula=?, expr=?, where_json=?, template=?, red_threshold=?, yellow_threshold=?, unit=?, data_source=?, status=?
       WHERE id=?`,
      [w.code, w.name, w.scope || "宏观", w.category || "时效", w.level || "YELLOW",
       w.formula || null, w.expr || null, JSON.stringify(w.conditions || []), w.template || null,
       w.red_threshold ?? null, w.yellow_threshold ?? null, w.unit || "", w.data_source || "biz_vehicle_pass", w.status ?? 1,
       req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/warningIndicator/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM warn_indicator WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

/** 公共变量（规则编辑器帮助面板） */
router.get("/warningIndicator/publicVariables", async (req, res, next) => {
  try {
    res.ok([
      { code: "{port_name}", name: "口岸名称", sample: "星门港" },
      { code: "{channel_name}", name: "通道名称", sample: "星门港1号通道" },
      { code: "{cur_value}", name: "当前指标值", sample: "36.5" },
      { code: "{threshold}", name: "触发阈值", sample: "24" },
      { code: "{warn_time}", name: "预警时间", sample: "2026-12-01 09:30:00" },
      { code: "{over_hours}", name: "等待超时小时数", sample: "27.4" },
      { code: "{yard_name}", name: "场站名称", sample: "星门港货运场站" },
      { code: "{queue_current}", name: "场站当前排队", sample: "86" }
    ]);
  } catch (e) { next(e); }
});

/** 数据源列表（规则编辑器） */
router.get("/warningIndicator/dataSources", async (req, res, next) => {
  try {
    res.ok([
      { table: "biz_vehicle_pass", name: "车辆通关记录", fields: ["plate_no", "ie_flag", "trade_type", "pass_minutes", "over_flag", "release_time"] },
      { table: "biz_yard", name: "场站", fields: ["capacity", "queue_current"] },
      { table: "eq_device", name: "智能装备", fields: ["status", "battery", "idle_minutes"] },
      { table: "goods_price", name: "商品价格", fields: ["import_price", "export_price"] },
      { table: "freight_record", name: "货运统计", fields: ["cargo_volume", "vehicles", "check_rate", "hit_rate"] }
    ]);
  } catch (e) { next(e); }
});

/** 表达式校验（演示：基础语法检查） */
router.post("/warningIndicator/expression/validate", async (req, res, next) => {
  try {
    const { expr } = req.body || {};
    const errors = [];
    if (!expr || !expr.trim()) errors.push("表达式不能为空");
    else {
      const open = (expr.match(/\(/g) || []).length;
      const close = (expr.match(/\)/g) || []).length;
      if (open !== close) errors.push(`括号不匹配：(${open} 个左括号 / ${close} 个右括号)`);
      if (!/[<>=!+\-*/]|COUNT|AVG|SUM|MAX|MIN/i.test(expr)) errors.push("未检测到运算符或聚合函数");
    }
    res.ok({ valid: errors.length === 0, errors });
  } catch (e) { next(e); }
});

/** 表达式试运行（演示：基于种子数据估算） */
router.post("/warningIndicator/expression/preview", async (req, res, next) => {
  try {
    const { expr, red_threshold, yellow_threshold } = req.body || {};
    // 演示实现：统计近 24h 预警记录数与超时车辆数作为样例输出
    const [overRows, warnRows] = await Promise.all([
      query(`SELECT over_flag, COUNT(*) c FROM biz_vehicle_pass WHERE release_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR) AND over_flag > 0 GROUP BY over_flag`),
      query(`SELECT level, COUNT(*) c FROM warn_record WHERE warn_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR) GROUP BY level`)
    ]);
    const red = warnRows.find((r) => r.level === "RED")?.c || 0;
    const yellow = warnRows.find((r) => r.level === "YELLOW")?.c || 0;
    const over24 = overRows.find((r) => r.over_flag === 24)?.c || 0;
    const over48 = overRows.find((r) => r.over_flag === 48)?.c || 0;
    const over72 = overRows.find((r) => r.over_flag === 72)?.c || 0;
    const sampleValue = over24 * 1 + over48 * 2 + over72 * 3;
    res.ok({
      expr,
      sample_value: sampleValue,
      red_threshold,
      yellow_threshold,
      level: sampleValue >= Number(red_threshold || 99999) ? "RED" : sampleValue >= Number(yellow_threshold || 99999) ? "YELLOW" : "正常",
      detail: {
        近24小时超时车辆: { 超24小时: over24, 超48小时: over48, 超72小时: over72 },
        近24小时预警记录: { 红色: red, 黄色: yellow }
      }
    });
  } catch (e) { next(e); }
});

// ================= 预警组合配置 =================
router.get("/warningCombinedRule", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT * FROM warn_combination ORDER BY id`));
  } catch (e) { next(e); }
});
router.post("/warningCombinedRule", async (req, res, next) => {
  try {
    const c = req.body || {};
    const r = await execute(
      `INSERT INTO warn_combination (name, conditions_json, logic, warn_type, warn_level, accept_units, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [c.name, JSON.stringify(c.conditions || []), c.logic || "AND", c.warn_type || "CONGESTION",
       c.warn_level || "YELLOW", c.accept_units || null, c.enabled ?? 1]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/warningCombinedRule/:id", async (req, res, next) => {
  try {
    const c = req.body || {};
    await execute(
      `UPDATE warn_combination SET name=?, conditions_json=?, logic=?, warn_type=?, warn_level=?, accept_units=?, enabled=?
       WHERE id=?`,
      [c.name, JSON.stringify(c.conditions || []), c.logic || "AND", c.warn_type || "CONGESTION",
       c.warn_level || "YELLOW", c.accept_units || null, c.enabled ?? 1, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/warningCombinedRule/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM warn_combination WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 监测任务 =================
router.get("/monitorTask/page", async (req, res, next) => {
  try {
    const { name, enabled, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM warn_monitor_task WHERE 1=1`;
    const params = [];
    if (name) { sql += ` AND name LIKE ?`; params.push(`%${name}%`); }
    if (enabled !== undefined && enabled !== "") { sql += ` AND enabled=?`; params.push(enabled); }
    sql += ` ORDER BY id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/monitorTask/current", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT * FROM warn_monitor_task WHERE enabled = 1 ORDER BY id`));
  } catch (e) { next(e); }
});
router.post("/monitorTask", async (req, res, next) => {
  try {
    const t = req.body || {};
    const r = await execute(
      `INSERT INTO warn_monitor_task (name, target, cron_expr, enabled) VALUES (?, ?, ?, ?)`,
      [t.name, t.target || null, t.cron_expr || "0 */5 * * * ?", t.enabled ?? 1]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/monitorTask/:id", async (req, res, next) => {
  try {
    const t = req.body || {};
    await execute(
      `UPDATE warn_monitor_task SET name=?, target=?, cron_expr=?, enabled=? WHERE id=?`,
      [t.name, t.target || null, t.cron_expr || "0 */5 * * * ?", t.enabled ?? 1, req.params.id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/monitorTask/:id", async (req, res, next) => {
  try { await execute(`DELETE FROM warn_monitor_task WHERE id=?`, [req.params.id]); res.ok(true); }
  catch (e) { next(e); }
});

// ================= 监测预警统计 =================
router.get("/monitorTaskStat/count", async (req, res, next) => {
  try {
    const [total, today, unhandled] = await Promise.all([
      query(`SELECT COUNT(*) c FROM warn_record`),
      query(`SELECT COUNT(*) c FROM warn_record WHERE DATE(warn_time) = CURDATE()`),
      query(`SELECT COUNT(*) c FROM warn_record WHERE status = '未处理'`)
    ]);
    res.ok({ total: total[0].c, today: today[0].c, unhandled: unhandled[0].c });
  } catch (e) { next(e); }
});
router.get("/monitorTaskStat/trend", async (req, res, next) => {
  try {
    const { days = 14 } = req.query;
    const rows = await query(
      `SELECT DATE(warn_time) AS d, COUNT(*) c,
              SUM(level='RED') red, SUM(level='YELLOW') yellow
         FROM warn_record
        WHERE warn_time >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY DATE(warn_time) ORDER BY d`, [Number(days)]);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/monitorTaskStat/type", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT indicator_code, COUNT(*) c FROM warn_record GROUP BY indicator_code ORDER BY c DESC`);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/monitorTaskStat/org", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT r.port_code, p.name AS port_name, COUNT(*) c
         FROM warn_record r LEFT JOIN sys_port p ON p.code = r.port_code
        GROUP BY r.port_code ORDER BY c DESC`);
    res.ok(rows);
  } catch (e) { next(e); }
});
router.get("/monitorTaskStat/handle", async (req, res, next) => {
  try {
    const rows = await query(`SELECT status, COUNT(*) c FROM warn_record GROUP BY status`);
    res.ok(rows);
  } catch (e) { next(e); }
});

export default router;
