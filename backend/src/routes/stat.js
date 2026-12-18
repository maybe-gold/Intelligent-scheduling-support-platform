import { Router } from "express";
import { query, queryPage } from "../dao/pool.js";
import { exportXlsx } from "../libs/excel.js";

const router = Router();

// ================== 首页指挥大屏 /stat/* 聚合 ==================

/** 口岸拥堵状态：当日通关量 vs 设计能力 */
router.get("/stat/portCongestionStatus", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.code AS organization, p.name AS port_name, p.design_capacity,
              COUNT(v.id) AS today_count
         FROM sys_port p
         LEFT JOIN biz_vehicle_pass v
           ON v.port_code = p.code AND v.release_time >= CURDATE() AND v.release_time < NOW()
        GROUP BY p.code, p.name, p.design_capacity`);
    const data = rows.map((r) => {
      const ratio = r.design_capacity ? r.today_count / r.design_capacity : 0;
      const waringLevel = ratio >= 0.85 ? "HIGH" : ratio >= 0.55 ? "MIDDLE" : "LOW";
      return {
        organization: r.organization,
        port_name: r.port_name,
        design_capacity: r.design_capacity,
        today_count: r.today_count,
        ratio: Number(ratio.toFixed(2)),
        waringLevel
      };
    });
    res.ok(data);
  } catch (e) { next(e); }
});

/** 当日通关车辆统计（按口岸出入境拆分，VehicleIE 柱图） */
router.get("/stat/carFlow", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT port_code,
              SUM(ie_flag='I') AS inbound,
              SUM(ie_flag='E') AS outbound,
              COUNT(*) AS total
         FROM biz_vehicle_pass
        WHERE release_time >= CURDATE()
        GROUP BY port_code`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 按小时车流（近12小时） */
router.get("/stat/carFlowByTime", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT DATE_FORMAT(release_time, '%H:00') AS hour, COUNT(*) c,
              SUM(ie_flag='I') inbound, SUM(ie_flag='E') outbound
         FROM biz_vehicle_pass
        WHERE release_time >= DATE_SUB(NOW(), INTERVAL 12 HOUR)
        GROUP BY DATE_FORMAT(release_time, '%H:00'), HOUR(release_time)
        ORDER BY HOUR(release_time)`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 通关时效监控：大贸/互市 各环节均时长 + 车辆数（PassTimeBox 卡片） */
router.get("/stat/statPassTime", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT trade_type, COUNT(*) cnt,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, declare_time, gate1_time)),1) AS avg_declare_to_gate1,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, gate1_time, gate2_time)),1) AS avg_gate1_to_gate2,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, yard_enter_time, yard_leave_time)),1) AS avg_yard,
              ROUND(AVG(pass_minutes),1) AS avg_total
         FROM biz_vehicle_pass
        WHERE release_time >= CURDATE()
        GROUP BY trade_type`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 平均通行时间：命中/非命中查验（AverageFlow） */
router.get("/stat/statPassTimeAvg", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT CASE WHEN check_time IS NOT NULL THEN '命中查验' ELSE '非命中查验' END AS check_type,
              ROUND(AVG(pass_minutes),1) AS avg_minutes, COUNT(*) cnt
         FROM biz_vehicle_pass
        WHERE release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        GROUP BY check_type`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 主口岸车辆异常（超24/48/72小时档位） */
router.get("/stat/portWarning", async (req, res, next) => {
  try {
    const port = req.query.port || "XSMG";
    const rows = await query(
      `SELECT SUM(over_flag >= 24) AS over24Hours,
              SUM(over_flag >= 48) AS over48Hours,
              SUM(over_flag >= 72) AS over72Hours,
              SUM(over_flag > 0) AS overAll
         FROM biz_vehicle_pass
        WHERE port_code = ? AND status = 1 AND over_flag > 0
          AND release_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)`, [port]);
    const r = rows[0] || {};
    res.ok({
      over0Hours: Number(r.overAll) || 0,
      over24Hours: Number(r.over24Hours) || 0,
      over48Hours: Number(r.over48Hours) || 0,
      over72Hours: Number(r.over72Hours) || 0
    });
  } catch (e) { next(e); }
});

/** 口岸调度情况：通知建议/短信提醒/视频调度/预警通知 计数（当日/本月/本年） */
router.get("/stat/dispatchMsg", async (req, res, next) => {
  try {
    const range = req.query.range === "year" ? "YEAR"
      : req.query.range === "month" ? "MONTH" : "DAY";
    const rows = await query(
      `SELECT dispatch_type, COUNT(*) c FROM disp_message
        WHERE dispatch_time >= DATE_SUB(NOW(), INTERVAL 1 ${range})
        GROUP BY dispatch_type`);
    const map = { NOTICE: 0, SMS: 0, VIDEO: 0, WARN: 0 };
    rows.forEach((r) => { if (map[r.dispatch_type] !== undefined) map[r.dispatch_type] = r.c; });
    res.ok(map);
  } catch (e) { next(e); }
});

/** 最新预警信息（滚动消息流） */
router.get("/stat/warningStat", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT t.id, t.title, t.warn_level, t.warn_time, t.port_code, p.name AS port_name
         FROM warn_task t LEFT JOIN sys_port p ON p.code = t.port_code
        ORDER BY t.warn_time DESC LIMIT 20`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 预约/通关车辆情况（滚动表：口岸/能力/预约/出入境/大贸/互市） */
router.get("/stat/carFlowAppoint", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.code, p.name, p.design_capacity AS capacity,
              IFNULL(appoint.cnt, 0) AS appoint,
              IFNULL(passed.cnt, 0) AS passed,
              IFNULL(passed.inbound, 0) AS inbound,
              IFNULL(passed.outbound, 0) AS outbound,
              IFNULL(passed.big_trade, 0) AS big_trade,
              IFNULL(passed.mutual, 0) AS mutual
         FROM sys_port p
         LEFT JOIN (
           SELECT port_code, COUNT(*) cnt FROM biz_vehicle_pass
            WHERE declare_time >= CURDATE() GROUP BY port_code
         ) appoint ON appoint.port_code = p.code
         LEFT JOIN (
           SELECT port_code, COUNT(*) cnt, SUM(ie_flag='I') inbound, SUM(ie_flag='E') outbound,
                  SUM(trade_type='大贸') big_trade, SUM(trade_type='互市') mutual
             FROM biz_vehicle_pass
            WHERE release_time >= CURDATE() GROUP BY port_code
         ) passed ON passed.port_code = p.code
        ORDER BY p.design_capacity DESC`);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 通关运行汇总（analyse 大屏顶部） */
router.get("/stat/passSummary", async (req, res, next) => {
  try {
    const range = req.query.range === "year" ? "YEAR" : req.query.range === "month" ? "MONTH" : "DAY";
    const rows = await query(
      `SELECT COUNT(*) total, ROUND(AVG(pass_minutes),1) avg,
              MIN(pass_minutes) min, MAX(pass_minutes) max
         FROM biz_vehicle_pass
        WHERE status=1 AND release_time >= DATE_SUB(NOW(), INTERVAL 1 ${range})`);
    res.ok(rows[0] || { total: 0, avg: 0, min: 0, max: 0 });
  } catch (e) { next(e); }
});

/** 天气（演示假数据） */
router.get("/weather/:org", async (req, res) => {
  const weathers = [
    { type: "sunny", text: "晴 22°C" },
    { type: "cloudy", text: "多云 19°C" },
    { type: "rain", text: "小雨 17°C" },
    { type: "overcast", text: "阴 18°C" }
  ];
  const idx = new Date().getDate() % weathers.length;
  res.ok(weathers[idx]);
});

// ================== 指标明细 /details/*（IndicatorModal 数据源，导出 M7 补） ==================

const DETAIL_SQL = {
  // 车辆通关明细
  vehicle: `SELECT v.id, v.plate_no AS 车牌号, v.ie_flag AS 出入境, v.trade_type AS 贸易类型,
                   v.declare_no AS 报关单号, v.port_code AS 口岸, v.declare_time AS 申报时间,
                   v.gate1_time AS 一道卡时间, v.gate2_time AS 二道卡时间,
                   v.yard_enter_time AS 进场时间, v.yard_leave_time AS 出场时间,
                   v.release_time AS 放行时间, v.pass_minutes AS 通关分钟, v.over_flag AS 超时档
              FROM biz_vehicle_pass v WHERE v.release_time >= CURDATE()`,
  // 平均通行时间明细（近7天 命中/非命中）
  averagePassTime: `SELECT v.plate_no AS 车牌号, v.port_code AS 口岸,
                           CASE WHEN v.check_time IS NOT NULL THEN '命中查验' ELSE '非命中查验' END AS 查验类型,
                           v.pass_minutes AS 通关分钟, v.release_time AS 放行时间
                      FROM biz_vehicle_pass v
                     WHERE v.release_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
  // 通行时效明细
  passTime: `SELECT v.plate_no AS 车牌号, v.trade_type AS 贸易类型,
                    TIMESTAMPDIFF(MINUTE, v.declare_time, v.gate1_time) AS 申报到一道卡,
                    TIMESTAMPDIFF(MINUTE, v.gate1_time, v.gate2_time) AS 一道到二道卡,
                    TIMESTAMPDIFF(MINUTE, v.yard_enter_time, v.yard_leave_time) AS 场站时长,
                    v.pass_minutes AS 总时长, v.release_time AS 放行时间
               FROM biz_vehicle_pass v
              WHERE v.release_time >= CURDATE()`,
  // 口岸预警明细（超时车辆）
  portWarning: `SELECT v.plate_no AS 车牌号, v.port_code AS 口岸, v.declare_time AS 申报时间,
                       v.release_time AS 放行时间, v.over_flag AS 超时档,
                       ROUND(TIMESTAMPDIFF(HOUR, v.declare_time, v.release_time)/24, 1) AS 等待天数
                  FROM biz_vehicle_pass v
                 WHERE v.over_flag > 0 AND v.release_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)`,
  // 货运统计明细
  carAndTruck: `SELECT f.date AS 日期, f.port_code AS 口岸, f.direction AS 方向,
                       f.vehicles AS 车辆数, f.loaded_vehicles AS 重载车辆,
                       ROUND(f.loaded_vehicles/GREATEST(f.vehicles,1)*100,1) AS 重载占比
                  FROM freight_record f
                 WHERE f.date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)`
};

for (const key of Object.keys(DETAIL_SQL)) {
  router.get(`/details/${key}`, async (req, res, next) => {
    try {
      const { port, page = 1, size = 20 } = req.query;
      let sql = DETAIL_SQL[key];
      const params = [];
      if (port && sql.includes("v.port_code")) {
        sql += ` AND v.port_code = ?`;
        params.push(port);
      }
      sql += ` ORDER BY 1 DESC`;
      res.ok(await queryPage(sql, params, page, size));
    } catch (e) { next(e); }
  });
}

// ================== 导出 /details/:key/export（xlsx，列与列表同源） ==================
// 13 个契约端点：vehicle/averagePassTime/passTime/passingTime/carFlow/carAndTruck/
//               channelPass/oneGate/twoGate/passArea/verifyCard/yardQueue/portWarning
// 未单独建 SQL 的 key 复用语义最接近的明细查询（演示口径）。
const EXPORT_ALIAS = {
  passingTime: "passTime",
  carFlow: "vehicle",
  channelPass: "passTime",
  oneGate: "vehicle",
  twoGate: "vehicle",
  passArea: "vehicle",
  verifyCard: "averagePassTime",
  yardQueue: "portWarning"
};
const EXPORT_NAMES = {
  vehicle: "车辆通关明细", averagePassTime: "平均通行时间明细", passTime: "通行时效明细",
  passingTime: "通行时效明细", portWarning: "口岸预警明细", carFlow: "车辆通关明细",
  carAndTruck: "货运统计明细", channelPass: "通道车辆通行明细", oneGate: "一道卡通行明细",
  twoGate: "二道卡放行明细", passArea: "通行区车辆明细", verifyCard: "查验卡口明细", yardQueue: "堆场排队明细"
};

router.get("/details/:key/export", async (req, res, next) => {
  try {
    const rawKey = req.params.key;
    const key = EXPORT_ALIAS[rawKey] || rawKey;
    const sql = DETAIL_SQL[key];
    if (!sql) return res.fail(404, "未知导出类型");
    const { port } = req.query;
    let full = sql;
    const params = [];
    if (port && sql.includes("v.port_code")) {
      full += ` AND v.port_code = ?`;
      params.push(port);
    }
    full += ` ORDER BY 1 DESC LIMIT 10000`;
    const rows = await query(full, params);
    // 中文别名即列定义（与列表同源）
    const columns = sql.match(/AS\s+([^\s,]+?)(?=\s*,|\s*$|\s+FROM)/g)
      ?.map((s) => s.replace(/^AS\s+/, "")) || [];
    const cols = columns.map((title) => ({ title, key: title }));
    await exportXlsx(res, cols, rows, EXPORT_NAMES[rawKey] || EXPORT_NAMES[key] || rawKey);
  } catch (e) { next(e); }
});

export default router;
