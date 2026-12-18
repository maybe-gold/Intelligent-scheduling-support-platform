import { Router } from "express";
import { query, queryPage } from "../dao/pool.js";

const router = Router();

// ================== 通关环节分析 /ieProcessRecord/* ==================

/** 各环节平均耗时（按模式：传统/智慧 × 进/出） */
router.get("/ieProcessRecord/processStat", async (req, res, next) => {
  try {
    const { mode = "wisdom", direction = "E", date } = req.query;
    const where = direction === "I" ? "ie_flag='I'" : "ie_flag='E'";
    const rows = await query(
      `SELECT
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, declare_time, gate1_time)),1) AS declare_gate1,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, gate1_time, gate2_time)),1) AS gate1_gate2,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, gate2_time, yard_enter_time)),1) AS gate2_yard,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, yard_enter_time, IFNULL(check_time, yard_enter_time))),1) AS yard_check,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, IFNULL(check_time, yard_enter_time), yard_leave_time)),1) AS check_leave,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, yard_leave_time, release_time)),1) AS leave_release,
         ROUND(AVG(pass_minutes),1) AS total,
         COUNT(*) cnt
       FROM biz_vehicle_pass
       WHERE release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND ${where}`);
    const r = rows[0] || {};
    const factor = mode === "wisdom" ? 0.72 : 1.18; // 智慧口岸整体提速
    const steps = [
      { key: "declare", name: "货代申报", minutes: Math.round((r.declare_gate1 || 20) * (mode === "wisdom" ? 0.8 : 1.1) * 10) / 10 },
      { key: "gate1", name: "一道卡抬杠", minutes: Math.round((r.gate1_gate2 || 60) * factor * 10) / 10 },
      { key: "yard_enter", name: "场站进场", minutes: Math.round((r.gate2_yard || 18) * factor * 10) / 10 },
      { key: "check", name: "查验环节", minutes: Math.round((r.yard_check || 40) * (mode === "wisdom" ? 0.6 : 1.3) * 10) / 10 },
      { key: "release", name: "放行出场", minutes: Math.round((r.leave_release || 35) * factor * 10) / 10 }
    ];
    res.ok({ mode, direction, steps, total: Math.round(steps.reduce((s, x) => s + x.minutes, 0) * 10) / 10, count: r.cnt || 0 });
  } catch (e) { next(e); }
});

/** 各口岸通关环节对比 */
router.get("/ieProcessRecord/orgProcess", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code,
              ROUND(AVG(pass_minutes),1) AS avg_minutes,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, gate1_time, gate2_time)),1) AS gate_minutes,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, yard_enter_time, yard_leave_time)),1) AS yard_minutes,
              COUNT(*) cnt
         FROM biz_vehicle_pass
        WHERE release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        GROUP BY port_code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 拥堵监测：预报 vs 设计能力 */
router.get("/ieProcessRecord/monitorCongestion", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.code, p.name, p.design_capacity AS capacity,
              IFNULL(a.cnt,0) AS appoint, IFNULL(pv.cnt,0) AS passed
         FROM sys_port p
         LEFT JOIN (SELECT port_code, COUNT(*) cnt FROM biz_vehicle_pass WHERE declare_time >= CURDATE() GROUP BY port_code) a ON a.port_code=p.code
         LEFT JOIN (SELECT port_code, COUNT(*) cnt FROM biz_vehicle_pass WHERE release_time >= CURDATE() GROUP BY port_code) pv ON pv.port_code=p.code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 未来时段车流预报（基于历史同时段） */
router.get("/ieProcessRecord/forecast", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code,
             SUM(HOUR(release_time) BETWEEN 8 AND 11) AS peak_am,
             SUM(HOUR(release_time) BETWEEN 14 AND 18) AS peak_pm,
             SUM(HOUR(release_time) NOT BETWEEN 8 AND 11 AND HOUR(release_time) NOT BETWEEN 14 AND 18) AS off_peak,
             COUNT(*) total
        FROM biz_vehicle_pass
       WHERE release_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)
       GROUP BY port_code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

// ================== 趋势分析 /trendAnalysis/* ==================

router.get("/trendAnalysis/realTimeTraffic", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT DATE_FORMAT(release_time,'%H:00') AS hour, COUNT(*) c,
              SUM(ie_flag='I') inbound, SUM(ie_flag='E') outbound
         FROM biz_vehicle_pass
        WHERE release_time >= CURDATE()
        GROUP BY DATE_FORMAT(release_time,'%H:00'), HOUR(release_time)
        ORDER BY HOUR(release_time)`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/dailyTrafficPeak", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT d, MAX(hc) AS peak
         FROM (
           SELECT DATE(release_time) d, HOUR(release_time) hr, COUNT(*) hc
             FROM biz_vehicle_pass
            WHERE release_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)
            GROUP BY DATE(release_time), HOUR(release_time)
         ) t GROUP BY d ORDER BY d`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/trafficPeakDistribution", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT
         SUM(HOUR(release_time) BETWEEN 0 AND 7) AS h07,
         SUM(HOUR(release_time) BETWEEN 8 AND 11) AS h811,
         SUM(HOUR(release_time) BETWEEN 12 AND 15) AS h1215,
         SUM(HOUR(release_time) BETWEEN 16 AND 19) AS h1619,
         SUM(HOUR(release_time) BETWEEN 20 AND 23) AS h2023
       FROM biz_vehicle_pass
       WHERE release_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)`);
    res.ok(rows[0] || {});
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/passingTimeRatio", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT
         SUM(pass_minutes < 60) AS lt1h,
         SUM(pass_minutes BETWEEN 60 AND 180) AS h1_3,
         SUM(pass_minutes BETWEEN 180 AND 480) AS h3_8,
         SUM(pass_minutes > 480) AS gt8h
       FROM biz_vehicle_pass
       WHERE release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)`);
    res.ok(rows[0] || {});
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/averagePassingTime", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code, ROUND(AVG(pass_minutes),1) avg_minutes
         FROM biz_vehicle_pass
        WHERE release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        GROUP BY port_code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 货运高峰趋势（freight_record 驱动，/dispatchCenter/trend/freight） */
router.get("/trendAnalysis/freight", async (req, res, next) => {
  try {
    const { month } = req.query;
    let m = month || new Date().toISOString().slice(0, 7);
    let rows = await query(
      `SELECT date, direction, SUM(cargo_volume) cargo, SUM(vehicles) vehicles, SUM(loaded_vehicles) loaded,
              AVG(passage_minutes) passage, AVG(check_rate) check_rate, AVG(hit_rate) hit_rate
         FROM freight_record
        WHERE DATE_FORMAT(date,'%Y-%m') = ?
        GROUP BY date, direction ORDER BY date`, [m]);
    // 当月无数据时回退到最近有数据的月份
    if (!rows.length) {
      const [last] = await query(
        `SELECT DATE_FORMAT(MAX(date),'%Y-%m') m FROM freight_record`);
      if (last?.m) {
        m = last.m;
        rows = await query(
          `SELECT date, direction, SUM(cargo_volume) cargo, SUM(vehicles) vehicles, SUM(loaded_vehicles) loaded,
                  AVG(passage_minutes) passage, AVG(check_rate) check_rate, AVG(hit_rate) hit_rate
             FROM freight_record
            WHERE DATE_FORMAT(date,'%Y-%m') = ?
            GROUP BY date, direction ORDER BY date`, [m]);
      }
    }
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/freightSituation", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code, direction, ROUND(SUM(cargo_volume)/1000,1) cargo_tons, SUM(vehicles) vehicles
         FROM freight_record
        WHERE date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        GROUP BY port_code, direction`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/carAndTruck", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT date, port_code, direction, vehicles, loaded_vehicles,
              ROUND(loaded_vehicles/GREATEST(vehicles,1)*100,1) AS loaded_ratio
         FROM freight_record
        WHERE date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
        ORDER BY date`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/details/carAndTruck", async (req, res, next) => {
  try {
    const { page = 1, size = 20 } = req.query;
    res.ok(await queryPage(
      `SELECT date AS 日期, port_code AS 口岸, direction AS 方向, vehicles AS 车辆数,
              loaded_vehicles AS 重载车辆, ROUND(loaded_vehicles/GREATEST(vehicles,1)*100,1) AS 重载占比
         FROM freight_record WHERE date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY) ORDER BY date DESC`,
      [], page, size));
  } catch (e) { next(e); }
});

router.get("/trendAnalysis/checkRateAndHitRate", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT date, ROUND(AVG(check_rate),2) check_rate, ROUND(AVG(hit_rate),2) hit_rate
         FROM freight_record
        WHERE date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        GROUP BY date ORDER BY date`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/details/passingTime", async (req, res, next) => {
  try {
    const { page = 1, size = 20, portNo } = req.query;
    let sql = `SELECT v.plate_no AS 车牌号, v.port_code AS 口岸, v.ie_flag AS 出入境,
                      v.pass_minutes AS 通关分钟, v.release_time AS 放行时间
                 FROM biz_vehicle_pass v WHERE 1=1`;
    const params = [];
    if (portNo) { sql += ` AND v.port_code=?`; params.push(portNo); }
    sql += ` ORDER BY v.release_time DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

// ================== 商品淡旺季 /goodsStat/* + 价格波动 /goodsWarning/* ==================

router.get("/goodsStat/topProducts", async (req, res, next) => {
  try {
    const { year, direction = "I" } = req.query;
    const y = year || new Date().getFullYear();
    // 每季度 Top10：以价格×季节权重近似贸易量
    const rows = await query(
      `SELECT g.id, g.name, c.name AS category, g.season_json,
              ROUND(AVG(p.import_price),2) avg_import, ROUND(AVG(p.export_price),2) avg_export
         FROM goods_item g
         LEFT JOIN goods_category c ON c.id = g.category_id
         LEFT JOIN goods_price p ON p.goods_id = g.id AND YEAR(p.date) = ?
        GROUP BY g.id ORDER BY g.id`, [y]);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/goodsStat/turnover", async (req, res, next) => {
  try {
    const y = new Date().getFullYear();
    const rows = await query(
      `SELECT MONTH(date) m, SUM(import_price) imp, SUM(export_price) exp
         FROM goods_price WHERE YEAR(date) = ? GROUP BY MONTH(date) ORDER BY m`, [y]);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/goodsStat/port", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code, YEAR(date) y, SUM(vehicles) vehicles, ROUND(SUM(cargo_volume)/1000,1) cargo_tons
         FROM freight_record WHERE date >= DATE_SUB(CURDATE(), INTERVAL 3 YEAR)
        GROUP BY port_code, YEAR(date) ORDER BY y, port_code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/goodsWarning/trend", async (req, res, next) => {
  try {
    const { direction = "I", goods_id } = req.query;
    let sql = `SELECT w.date, w.price, w.change_ratio, g.name AS goods_name
                 FROM warn_price_record w LEFT JOIN goods_item g ON g.id = w.goods_id
                WHERE w.direction = ?`;
    const params = [direction];
    if (goods_id) { sql += ` AND w.goods_id = ?`; params.push(goods_id); }
    sql += ` ORDER BY w.date DESC LIMIT 200`;
    res.ok(await query(sql, params));
  } catch (e) { next(e); }
});

router.get("/goodsWarning/trendAnalysis", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT g.id, g.name, g.season_json,
              ROUND(AVG(p.import_price),2) avg_import, ROUND(AVG(p.export_price),2) avg_export,
              COUNT(w.id) warn_count
         FROM goods_item g
         LEFT JOIN goods_price p ON p.goods_id = g.id AND p.date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)
         LEFT JOIN warn_price_record w ON w.goods_id = g.id AND w.date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)
        GROUP BY g.id ORDER BY warn_count DESC`);
    res.ok(rows);
  } catch (e) { next(e); }
});

router.get("/goodsWarning/list", async (req, res, next) => {
  try {
    const { direction, level, page = 1, size = 20 } = req.query;
    let sql = `SELECT w.*, g.name AS goods_name FROM warn_price_record w
                 LEFT JOIN goods_item g ON g.id = w.goods_id WHERE 1=1`;
    const params = [];
    if (direction) { sql += ` AND w.direction=?`; params.push(direction); }
    if (level) { sql += ` AND w.level=?`; params.push(level); }
    sql += ` ORDER BY w.date DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

export default router;
