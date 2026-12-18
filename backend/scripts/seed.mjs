/**
 * 批量种子数据生成器：生成 sql/03_data.sql（与 01/02 一起由 reset.mjs 执行）
 *
 * mulberry32(2026) 固定种子 → 输出确定性可再生的 SQL。
 * 数据锚点 = 脚本运行当日，回溯 60 天（保证"今日"大屏有数据）。
 *
 * 用法：node scripts/seed.mjs [--days 60]
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const argDays = Number(process.argv.includes("--days")
  ? process.argv[process.argv.indexOf("--days") + 1] : 60) || 60;
const DAYS = argDays;

// ---------- 可复现随机 ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const ri = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const rf = (min, max, digits = 1) =>
  Number((rand() * (max - min) + min).toFixed(digits));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// ---------- 基础维度（与 02_base.sql 一致） ----------
const PORTS = [
  { code: "XSMG", seq: "01", suf: "MG", cap: 1200 },
  { code: "XSWC", seq: "02", suf: "WC", cap: 1200 },
  { code: "XSQY", seq: "06", suf: "QY", cap: 2500 },
  { code: "XSBL", seq: "04", suf: "BL", cap: 200 },
  { code: "XSYG", seq: "09", suf: "YG", cap: 300 },
  { code: "XSXY", seq: "07", suf: "LY", cap: 900 },
  { code: "XSTQ", seq: "08", suf: "TQ", cap: 60 },
  { code: "XSSZ", seq: "02", suf: "SZ", cap: 80 }
];
const YARDS = { XSMG: [1, 2], XSWC: [3], XSQY: [4], XSBL: [5], XSXY: [6], XSYG: [7], XSTQ: [8], XSSZ: [9] };
// channel_id → [bayonet 一道卡id, 二道卡id]（02_base 中的 id）
const GATES = {
  XSMG: { I: [1, 2], E: [3, 4] },
  XSWC: { I: [7, 8], E: [7, 8] },
  XSQY: { I: [9, 10], E: [9, 10] },
  XSBL: { I: [11, 11], E: [11, 11] },
  XSXY: { I: [12, 13], E: [12, 13] },
  XSYG: { I: [14, 14], E: [14, 14] },
  XSTQ: { I: [15, 15], E: [15, 15] },
  XSSZ: { I: [16, 16], E: [16, 16] }
};
const CHANNEL_BY_PORT = {
  XSMG: ["730100101MG", "730100202MG", "730100303MG", "730100404MG"],
  XSWC: ["730200101WC", "730200202WC"],
  XSQY: ["730600101QY", "730600202QY"],
  XSBL: ["730400101BL", "730400202BL"],
  XSXY: ["730700101LY", "730700202LY"],
  XSYG: ["730900101YG", "730900202YG"],
  XSTQ: ["730800101TQ", "730800202TQ"],
  XSSZ: ["730020303SZ", "730020404SZ"]
};

// ---------- 工具 ----------
const pad = (n, w) => String(n).padStart(w, "0");
const d2 = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
const dt = (d) =>
  `${d2(d)} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`;
const addMin = (d, m) => new Date(d.getTime() + m * 60000);
const esc = (v) =>
  v === null || v === undefined ? "NULL" :
  typeof v === "number" || typeof v === "boolean" ? v :
  typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : `'${JSON.stringify(v)}'`;

/** 批量 INSERT 生成器 */
function* batchInsert(table, columns, rows, size = 500) {
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    const values = chunk
      .map((r) => `(${r.map((v) => esc(v)).join(",")})`)
      .join(",\n");
    yield `INSERT INTO ${table} (${columns.join(",")}) VALUES\n${values};\n`;
  }
}

const out = [];
out.push(`-- 自动生成：node scripts/seed.mjs --days ${DAYS}（mulberry32/2026）\n`);
out.push("USE smartport_dispatch;\n\nSET FOREIGN_KEY_CHECKS=0;\n");

// =====================================================================
// 1. 车辆通关记录（核心大表，~9万行）
// =====================================================================
const today = new Date();
today.setHours(0, 0, 0, 0);
const vehicleRows = [];
const yardQueueRows = [];
const releaseRows = [];
let vehicleId = 0;

for (let dayOff = DAYS - 1; dayOff >= 0; dayOff--) {
  const day = new Date(today.getTime() - dayOff * 86400000);
  const isWeekend = day.getDay() === 0 || day.getDay() 	=== 6;
  const dateStr = d2(day);

  for (const port of PORTS) {
    // 日通关量：设计能力 10%~35%，周末 -30%，主口岸略高
    let n = Math.round(
      port.cap * rf(0.1, 0.35, 3) * (isWeekend ? 0.7 : 1) * (port.code === "XSMG" ? 1.2 : 1)
    );
    n = Math.max(3, Math.min(n, 600));
    const isToday = dayOff === 0;

    for (let i = 0; i < n; i++) {
      vehicleId++;
      // 双峰分布：9-11 / 15-18
      const hour = rand() < 0.65
        ? pick([8, 9, 9, 10, 10, 10, 11, 11, 12])
        : pick([14, 15, 15, 16, 16, 17, 17, 18, 19]);
      const declare = new Date(day.getTime() + hour * 3600000 + ri(0, 59) * 60000);
      if (isToday && declare > new Date()) continue; // 未来时刻不生成

      const ieFlag = rand() < 0.55 ? "E" : "I";
      const trade = rand() < 0.7 ? "大贸" : "互市";
      const plate = `星${pick(["A", "B", "C", "D", "E"])}${ri(10000, 99999)}`;
      const declareNo = `730${port.seq}${dateStr.replaceAll("-", "")}${pad(i, 4)}`;
      const gates = GATES[port.code][ieFlag];
      const channel = pick(
        CHANNEL_BY_PORT[port.code].filter((c) =>
          ieFlag === "I" ? c.includes("101") || c.includes("303") : c.includes("202") || c.includes("404")
        ).length ? CHANNEL_BY_PORT[port.code].filter((c) =>
          ieFlag === "I" ? c.includes("101") || c.includes("303") : c.includes("202") || c.includes("404")
        ) : CHANNEL_BY_PORT[port.code]
      );
      const bayonetCode = String(73000000000000 + gates[0] * 1000000000 + ri(0, 9));

      // 环节耗时（分钟）
      const toGate1 = ri(5, 40);
      const gate1to2 = ri(10, 120);
      const yardHours = rf(0.5, 8, 1);
      const checkMins = rand() < 0.15 ? ri(20, 200) : 0; // 15% 命中查验

      // 超时档位
      let over = 0;
      const r = rand();
      if (r < 0.001) over = 72;
      else if (r < 0.005) over = 48;
      else if (r < 0.02) over = 24;
      const extraWaitHours = over > 0 ? over + ri(1, 12) : 0;

      const declareT = declare;
      const gate1T = addMin(declareT, toGate1 + extraWaitHours * 60);
      const gate2T = addMin(gate1T, gate1to2);
      const yardIn = addMin(gate2T, ri(5, 30));
      const checkT = checkMins ? addMin(yardIn, ri(10, 60)) : null;
      const yardOut = addMin(checkT || yardIn, checkMins + ri(10, 90));
      const release = addMin(yardOut, ri(5, 20));
      const passMinutes = Math.max(1, Math.round((release - declareT) / 60000));

      // 今日在途一部分未放行
      const inTransit = isToday && rand() < 0.3;
      const releasedT = inTransit ? null : release;

      vehicleRows.push([
        vehicleId, plate, ieFlag, trade, declareNo, port.code, channel,
        bayonetCode, dt(declareT), dt(gate1T), dt(gate2T), dt(yardIn),
        dt(yardOut), checkT ? dt(checkT) : null, releasedT ? dt(releasedT) : null,
        inTransit ? 0 : passMinutes, inTransit ? 0 : 1, over
      ]);

      // 堆场排队明细（部分车辆）
      if (rand() < 0.15) {
        yardQueueRows.push([
          pick(YARDS[port.code]), plate, dt(yardIn), dt(yardOut),
          Math.round((yardOut - yardIn) / 60000)
        ]);
      }
      // 放行记录
      if (!inTransit && rand() < 0.6) {
        releaseRows.push([
          `RL${dateStr.replaceAll("-", "")}${pad(vehicleId % 100000, 5)}`,
          `730${port.seq}`,
          channel, bayonetCode, port.code,
          dt(releasedT), `BL${dateStr.replaceAll("-", "")}${pad(i, 3)}`,
          over > 0 ? "超时车辆关注" : "正常验放", plate, 1, ieFlag === "I" ? 1 : 2
        ]);
      }
    }
  }
}

out.push("-- 车辆通关记录（约 " + vehicleRows.length + " 行）\n");
for (const sql of batchInsert(
  "biz_vehicle_pass",
  ["id","plate_no","ie_flag","trade_type","declare_no","port_code","channel_code","bayonet_code",
   "declare_time","gate1_time","gate2_time","yard_enter_time","yard_leave_time","check_time",
   "release_time","pass_minutes","status","over_flag"],
  vehicleRows
)) out.push(sql);

out.push("-- 堆场排队明细\n");
for (const sql of batchInsert(
  "biz_yard_queue", ["yard_id","plate_no","enqueue_time","dequeue_time","queue_minutes"], yardQueueRows
)) out.push(sql);

out.push("-- 放行记录\n");
for (const sql of batchInsert(
  "biz_release_record",
  ["record_no","customs_code","channel_name","bayonet_no","port_code","release_time","batch_no","tip","plate_no","released","crossed"],
  releaseRows
)) out.push(sql);

// =====================================================================
// 2. 排班人员 + 排班计划
// =====================================================================
const SURNAMES = ["张","李","王","刘","陈","杨","黄","周","吴","徐","孙","马","朱","胡","郭","何","林","罗","高","梁"];
const GIVEN = ["伟","敏","静","磊","军","洋","勇","艳","杰娟","涛","明","超","秀英","霞","平","刚","桂英","文","辉","晨","宇","欣","悦","宸"];
const personRows = [];
const persons = [];
let personId = 0;
for (const org of [2, 3, 4, 5]) {
  for (let i = 0; i < 12; i++) {
    personId++;
    const name = pick(SURNAMES) + pick(GIVEN);
    const port = ["XSMG", "XSWC", "XSQY", "XSXY"][org - 2];
    persons.push({ id: personId, org, port });
    personRows.push([personId, name, org, ri(1, 8), ri(1, 2), `139${ri(10000000, 99999999)}`, port]);
  }
}
out.push("-- 排班人员\n");
for (const sql of batchInsert(
  "sch_person", ["id","name","org_id","post_id","sex","phone","port_code"], personRows
)) out.push(sql);

const scheduleRows = [];
let schedId = 0;
for (let dayOff = DAYS - 1; dayOff >= -7; dayOff--) {
  const day = new Date(today.getTime() - dayOff * 86400000);
  const dateStr = d2(day);
  const perDay = ri(18, 30);
  for (let i = 0; i < perDay; i++) {
    schedId++;
    const p = pick(persons);
    const st = dayOff <= 0 ? pick(["draft", "pending"]) : pick(["approved", "approved", "approved", "rejected"]);
    scheduleRows.push([schedId, dateStr, p.id, p.org, ri(1, 4), ri(1, 8), p.port, st, null]);
  }
}
out.push("-- 排班计划（约 " + scheduleRows.length + " 行）\n");
for (const sql of batchInsert(
  "sch_schedule",
  ["id","sch_date","person_id","org_id","shift_id","post_id","port_code","status","audit_remark"],
  scheduleRows
)) out.push(sql);

// =====================================================================
// 3. 智能装备 + 摄像头 + 设备预警
// =====================================================================
const deviceRows = [];
let devId = 0;
const DEVICE_DEFS = [
  { type: "AGV", prefix: "AGV", count: 80, names: ["无人牵引车", "无人摆渡车", "AGV运输车"] },
  { type: "LIFT", prefix: "LFT", count: 60, names: ["龙门吊", "正面吊", "岸桥吊"] },
  { type: "CAR", prefix: "CAR", count: 40, names: ["消杀车", "检疫查验车", "巡逻检疫车"] },
  { type: "COLLECT", prefix: "CLT", count: 40, names: ["数据采集站", "汇总一体机"] },
  { type: "SERVER", prefix: "SRV", count: 30, names: ["应用服务器", "数据库服务器"] },
  { type: "NETWORK", prefix: "NET", count: 35, names: ["核心交换机", "汇聚交换机", "路由器"] },
  { type: "STORAGE", prefix: "STO", count: 25, names: ["磁盘阵列", "备份存储"] }
];
for (const def of DEVICE_DEFS) {
  for (let i = 1; i <= def.count; i++) {
    devId++;
    const port = pick(PORTS).code;
    const statusRoll = rand();
    const status = statusRoll < 0.7 ? "RUNNING" : statusRoll < 0.85 ? "IDLE" : statusRoll < 0.95 ? "FAULT" : "OFF";
    deviceRows.push([
      devId, def.type, `${def.prefix}${pad(i, 4)}`, `${pick(def.names)}-${pad(i, 3)}`,
      `X-${def.prefix}-2024`, port, pick(["星门港作业区", "青崖港作业区", "临渊港作业区"]),
      pick(["装备保障处", "通关管理处"]), pick(["卡口A区", "场站B区", "查验区", "通道1"]),
      pick(SURNAMES) + pick(GIVEN), `137${ri(10000000, 99999999)}`, status,
      def.type === "AGV" ? ri(15, 100) : 100,
      status === "IDLE" ? ri(10, 600) : 0,
      rf(100, 9000, 1), ri(0, 320), i
    ]);
  }
}
out.push("-- 智能装备台账（约 " + deviceRows.length + " 行）\n");
for (const sql of batchInsert(
  "eq_device",
  ["id","device_type","code","name","model","port_code","org","dept","install_site","owner","owner_phone",
   "status","battery","idle_minutes","running_hours","task_count","sort_no"],
  deviceRows
)) out.push(sql);

const cameraRows = [];
const CAM_SITES = ["一道卡", "二道卡", "查验区", "场站出入口", "通道全景", "闸口"];
for (let i = 1; i <= 64; i++) {
  const port = pick(PORTS).code;
  const site = pick(CAM_SITES);
  cameraRows.push([
    i, `CAM${pad(i, 4)}`, `${port}港${site}摄像头`,
    port, pick(CHANNEL_BY_PORT[port]),
    `${port}港${site}`,
    `/videos/demo-${ri(1, 4)}.mp4`, ri(0, 1) ? 1 : 0,
    pick(["枪机", "球机", "全景"]), `HIK-DS-${ri(1000, 9999)}`, `SN${ri(100000, 999999)}`,
    pick(YARDS[port]), pick(["RUNNING", "RUNNING", "RUNNING", "IDLE", "FAULT"])
  ]);
}
out.push("-- 摄像头台账\n");
for (const sql of batchInsert(
  "eq_camera",
  ["id","code","name","port_code","channel_code","location","stream_url","pull_status","camera_type","model","serial_no","yard_id","status"],
  cameraRows
)) out.push(sql);

const deviceWarnRows = [];
for (let i = 0; i < 800; i++) {
  const d = new Date(today.getTime() - ri(0, 30) * 86400000 - ri(0, 86400) * 1000);
  const dev = pick(deviceRows);
  deviceWarnRows.push([
    dev[0], dev[2], pick(["离线告警", "电量低", "通信异常", "传感器故障", "温度过高"]),
    rand() < 0.3 ? "RED" : "YELLOW",
    `${dev[3]} 发生${pick(["离线", "电量低于20%", "通信中断", "传感器异常"])}，请及时处理`,
    dt(d)
  ]);
}
out.push("-- 设备预警记录\n");
for (const sql of batchInsert(
  "eq_device_warn", ["device_id","device_code","warn_type","level","content","warn_time"], deviceWarnRows
)) out.push(sql);

// =====================================================================
// 4. 预警记录 + 价格
// =====================================================================
const INDICATORS = ["W-Over24", "W-YardFull", "W-CapacityOver", "W-DeviceFault", "W-PriceUp"];
const warnRows = [];
for (let i = 0; i < 3000; i++) {
  const d = new Date(today.getTime() - ri(0, 30) * 86400000 - ri(0, 86400) * 1000);
  const port = pick(PORTS).code;
  const ind = pick(INDICATORS);
  warnRows.push([
    dt(d), port, ind, rand() < 0.35 ? "RED" : "YELLOW", rf(1, 120, 1),
    `${port}口岸 指标${ind} 超过阈值，当前值 ${rf(1, 120, 0)}`,
    pick(["未处理", "已处理", "处理中"])
  ]);
}
out.push("-- 预警记录\n");
for (const sql of batchInsert(
  "warn_record", ["warn_time","port_code","indicator_code","level","cur_value","content","status"], warnRows
)) out.push(sql);

const priceRows = [];
const priceWarnRows = [];
const GOODS_COUNT = 15;
const basePrice = Array.from({ length: GOODS_COUNT }, () => rf(5, 300, 2));
for (let dayOff = 364; dayOff >= 0; dayOff--) {
  const day = new Date(today.getTime() - dayOff * 86400000);
  const dateStr = d2(day);
  const season = Math.floor((day.getMonth() / 12) * 4 * Math.PI) + Math.PI / 2;
  for (let g = 0; g < GOODS_COUNT; g++) {
    const drift = Math.sin(season) * basePrice[g] * 0.15 + (rand() - 0.5) * basePrice[g] * 0.06;
    const imp = Number((basePrice[g] + drift).toFixed(2));
    const exp = Number((imp * rf(0.85, 1.15, 3)).toFixed(2));
    priceRows.push([g + 1, dateStr, imp, exp]);
    const chg = Number(((imp - basePrice[g]) / basePrice[g]).toFixed(4));
    if (Math.abs(chg) >= 0.08) {
      priceWarnRows.push([dateStr, g + 1, rand() < 0.6 ? "I" : "E", imp, chg, Math.abs(chg) >= 0.15 ? "RED" : "YELLOW"]);
    }
    basePrice[g] = imp * 0.98 + basePrice[g] * 0.02; // 缓慢随机游走
  }
}
out.push("-- 商品价格（约 " + priceRows.length + " 行）\n");
for (const sql of batchInsert(
  "goods_price", ["goods_id","date","import_price","export_price"], priceRows
)) out.push(sql);
out.push("-- 价格波动预警\n");
for (const sql of batchInsert(
  "warn_price_record", ["date","goods_id","direction","price","change_ratio","level"], priceWarnRows
)) out.push(sql);

// =====================================================================
// 5. 货运统计
// =====================================================================
const freightRows = [];
for (let dayOff = 364; dayOff >= 0; dayOff--) {
  const day = new Date(today.getTime() - dayOff * 86400000);
  const dateStr = d2(day);
  for (const port of PORTS) {
    for (const dir of ["I", "E"]) {
      const vehicles = Math.round(port.cap * rf(0.1, 0.35, 3));
      freightRows.push([
        dateStr, port.code, dir,
        vehicles * rf(8, 25, 2),
        Math.round(vehicles * rf(0.6, 0.9, 2)),
        vehicles,
        rf(40, 320, 1),
        rf(2, 18, 2),
        rf(5, 40, 2)
      ]);
    }
  }
}
out.push("-- 货运统计（约 " + freightRows.length + " 行）\n");
for (const sql of batchInsert(
  "freight_record",
  ["date","port_code","direction","cargo_volume","loaded_vehicles","vehicles","passage_minutes","check_rate","hit_rate"],
  freightRows
)) out.push(sql);

// =====================================================================
// 6. 调度任务/消息 + 业务数据采集 + 日志
// =====================================================================
const taskRows = [];
const TASK_TYPES = ["通关疏导", "错峰报关", "设备抢修", "应急调度", "预警处置", "会议调度"];
for (let i = 0; i < 500; i++) {
  const dayOff = ri(0, 30);
  const pub = new Date(today.getTime() - dayOff * 86400000 - ri(0, 86400) * 1000);
  const status = dayOff > 2 ? pick(["done", "done", "done"]) : pick(["published", "pending", "done"]);
  taskRows.push([
    `【${pick(PORTS).code}】${pick(TASK_TYPES)}任务-${pad(i + 1, 4)}`,
    pick(TASK_TYPES),
    `${pick(PORTS).code}口岸${pick(["车流量增大", "出现拥堵苗头", "设备异常", "预警触发"])}，请相关单位按预案处置`,
    pick(PORTS).code, pick(["陈调度", "林预警", "赵装备", "系统管理员"]),
    dt(pub), dt(addMin(pub, ri(60, 2880))), pick(["通关管理处", "装备保障处", "预警监测处"]),
    null, status
  ]);
}
out.push("-- 调度任务\n");
for (const sql of batchInsert(
  "disp_task",
  ["title","task_type","content","port_code","publisher","publish_time","expect_time","dept","receivers","status"],
  taskRows
)) out.push(sql);

const msgRows = [];
const MSG_TEMPLATES = {
  NOTICE: ["{}今日通关计划预约车辆 {} 辆，建议错峰报关", "{}通关秩序正常，平均通关时长 {} 分钟"],
  SMS: ["向{}超24小时滞留车辆企业发送催促提离短信 {} 条", "{}场站满仓提醒短信已发送"],
  WARN: ["{}当日预约量已达设计能力 {}%，触发{}级预警", "{}设备故障预警：{}，已派单处理"],
  VIDEO: ["召开{}晚间通关协调视频调度会", "{}远程视频会商完成"]
};
for (let i = 0; i < 2000; i++) {
  const d = new Date(today.getTime() - ri(0, 60) * 86400000 - ri(0, 86400) * 1000);
  const type = pick(Object.keys(MSG_TEMPLATES));
  const tpl = pick(MSG_TEMPLATES[type]);
  const content = tpl
    .replace("{}", pick(PORTS).code + "口岸")
    .replace("{}", String(ri(80, 1200)))
    .replace("{}", String(ri(0, 5)));
  msgRows.push([type, dt(d), type === "VIDEO" ? "USER" : "SYSTEM", content]);
}
out.push("-- 调度消息（大屏滚动）\n");
for (const sql of batchInsert(
  "disp_message", ["dispatch_type","dispatch_time","sender_type","dispatch_content"], msgRows
)) out.push(sql);

const collectRows = [];
for (let i = 0; i < 500; i++) {
  collectRows.push([
    ri(1, 5), pick(["车辆", "企业", "单证", "设备", "场站"]),
    `${pick(["海关", "边检", "海事", "税务", "口岸"])}数据采集-${pad(i + 1, 3)}`,
    ri(0, 1) ? 1 : 0
  ]);
}
out.push("-- 业务数据采集\n");
for (const sql of batchInsert(
  "biz_data_collect", ["object_id","data_type","data_name","status"], collectRows
)) out.push(sql);

const logRows = [];
const LOG_PATHS = ["/task", "/scheduleStaff", "/warningParam", "/device", "/camera", "/user", "/menu", "/dict/value"];
const LOG_METHODS = ["POST", "PUT", "DELETE"];
for (let i = 0; i < 2000; i++) {
  const d = new Date(today.getTime() - ri(0, 30) * 86400000 - ri(0, 86400) * 1000);
  logRows.push([
    pick(["admin", "sched01", "warn01", "equip01"]),
    pick(LOG_PATHS).split("/")[1],
    `${pick(LOG_METHODS)} ${pick(LOG_PATHS)}`, pick(LOG_METHODS),
    `${pick(LOG_PATHS)}?t=${ri(1000, 9999)}`, `172.21.${ri(0, 255)}.${ri(0, 255)}`, ri(10, 900), dt(d)
  ]);
}
out.push("-- 操作日志\n");
for (const sql of batchInsert(
  "sys_log", ["user_name","module","action","method","url","ip","cost_ms","created_at"], logRows
)) out.push(sql);

out.push("\nSET FOREIGN_KEY_CHECKS=1;\n");

const outFile = path.resolve(__dirname, "../sql/03_data.sql");
writeFileSync(outFile, out.join(""));
console.log(`✓ 03_data.sql 已生成：
  - 车辆通关 ${vehicleRows.length} 行
  - 堆场排队 ${yardQueueRows.length} 行 / 放行记录 ${releaseRows.length} 行
  - 排班人员 ${personRows.length} / 排班计划 ${scheduleRows.length} 行
  - 装备 ${deviceRows.length} / 摄像头 ${cameraRows.length} / 设备预警 ${deviceWarnRows.length}
  - 预警记录 ${warnRows.length} / 价格 ${priceRows.length} / 价格预警 ${priceWarnRows.length}
  - 货运统计 ${freightRows.length} / 任务 ${taskRows.length} / 消息 ${msgRows.length}`);
