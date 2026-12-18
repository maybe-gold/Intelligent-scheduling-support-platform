import { execute, query } from "../dao/pool.js";
import config from "../config/index.js";

/**
 * 数据活性引擎：让大屏 30s 轮询"真的在动"
 * - 每 30s：插入 1~6 条"刚刚放行"的车辆（时间戳=当前时刻，时效按正态分布）
 * - 每 60s：场站排队数小幅波动
 * - 每 5min：按概率插入 1 条调度消息 + 低概率插入 1 条预警记录
 * 计数类指标不加噪，保证卡片与明细弹窗数字可对账。
 */
let timer30 = null;
let timer60 = null;
let timer5min = null;

const PORT_WEIGHTS = [
  { code: "XSMG", w: 0.3, suf: "MG" },
  { code: "XSWC", w: 0.22, suf: "WC" },
  { code: "XSQY", w: 0.22, suf: "QY" },
  { code: "XSXY", w: 0.12, suf: "LY" },
  { code: "XSYG", w: 0.06, suf: "YG" },
  { code: "XSBL", w: 0.04, suf: "BL" },
  { code: "XSSZ", w: 0.02, suf: "SZ" },
  { code: "XSTQ", w: 0.02, suf: "TQ" }
];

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

function pickPort() {
  const r = Math.random();
  let acc = 0;
  for (const p of PORT_WEIGHTS) {
    acc += p.w;
    if (r <= acc) return p;
  }
  return PORT_WEIGHTS[0];
}

function gaussian(min, max) {
  // 近似正态：三次平均
  const v = (Math.random() + Math.random() + Math.random()) / 3;
  return Math.round(min + v * (max - min));
}

function dt(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

let seq = Date.now() % 100000;

/** 插入"刚刚放行"的车辆 */
async function insertVehicle() {
  const n = 1 + Math.floor(Math.random() * 6);
  for (let i = 0; i < n; i++) {
    const port = pickPort();
    const ieFlag = Math.random() < 0.55 ? "E" : "I";
    const trade = Math.random() < 0.7 ? "大贸" : "互市";
    const plate = `星${["A", "B", "C", "D", "E"][Math.floor(Math.random() * 5)]}${Math.floor(10000 + Math.random() * 89999)}`;
    const declareNo = `730${port.code.slice(3)}${dt(new Date()).replaceAll("-", "").slice(0, 8)}${String(seq++ % 10000).padStart(4, "0")}`;
    const channel = CHANNEL_BY_PORT[port.code]?.[Math.floor(Math.random() * 2)] || null;
    const bayonet = `7300${Math.floor(10000000000 + Math.random() * 89999999999)}`.slice(0, 14);

    const now = new Date();
    const declare = new Date(now.getTime() - gaussian(30, 300) * 60000);
    const gate1 = new Date(declare.getTime() + gaussian(5, 40) * 60000);
    const gate2 = new Date(gate1.getTime() + gaussian(10, 120) * 60000);
    const yardIn = new Date(gate2.getTime() + gaussian(5, 30) * 60000);
    const check = Math.random() < 0.15 ? new Date(yardIn.getTime() + gaussian(10, 60) * 60000) : null;
    const yardOut = new Date((check || yardIn).getTime() + (check ? gaussian(20, 200) : gaussian(10, 90)) * 60000);
    const release = now;
    const passMinutes = Math.max(1, Math.round((release.getTime() - declare.getTime()) / 60000));
    const over = Math.random() < 0.02 ? (Math.random() < 0.1 ? 48 : 24) : 0;

    await execute(
      `INSERT INTO biz_vehicle_pass
        (plate_no, ie_flag, trade_type, declare_no, port_code, channel_code, bayonet_code,
         declare_time, gate1_time, gate2_time, yard_enter_time, yard_leave_time, check_time,
         release_time, pass_minutes, status, over_flag)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [plate, ieFlag, trade, declareNo, port.code, channel, bayonet,
       dt(declare), dt(gate1), dt(gate2), dt(yardIn), dt(yardOut),
       check ? dt(check) : null, dt(release), passMinutes, over]
    );
  }
}

/** 场站排队波动 */
async function fluctuateYards() {
  const yards = await query(`SELECT id, queue_current, capacity FROM biz_yard`);
  for (const y of yards) {
    const delta = Math.round((Math.random() - 0.45) * 6); // 略偏增长
    const next = Math.max(0, Math.min(y.capacity, y.queue_current + delta));
    await execute(`UPDATE biz_yard SET queue_current=? WHERE id=?`, [next, y.id]);
  }
}

/** 调度消息 + 预警记录 */
async function insertMessages() {
  const msgs = [
    ["NOTICE", "星门港当前小时放行车辆平稳，通行秩序良好"],
    ["SMS", "向星门港滞留车辆企业发送错峰提醒短信"],
    ["WARN", "临渊港当日预约量接近设计能力，请关注"],
    ["VIDEO", "星枢省调度中心召开例行视频调度会"]
  ];
  const m = msgs[Math.floor(Math.random() * msgs.length)];
  await execute(
    `INSERT INTO disp_message (dispatch_type, dispatch_content, sender_type, dispatch_time)
     VALUES (?, ?, ?, NOW())`, m);
  if (Math.random() < 0.5) {
    const ports = ["XSMG", "XSQY", "XSWC", "XSXY"];
    const inds = ["W-Over24", "W-YardFull", "W-CapacityOver", "W-DeviceFault", "W-PriceUp"];
    const port = ports[Math.floor(Math.random() * ports.length)];
    const ind = inds[Math.floor(Math.random() * inds.length)];
    const level = Math.random() < 0.3 ? "RED" : "YELLOW";
    await execute(
      `INSERT INTO warn_record (warn_time, port_code, indicator_code, level, cur_value, content, status)
       VALUES (NOW(), ?, ?, ?, ?, ?, '未处理')`,
      [port, ind, level, Math.floor(1 + Math.random() * 80),
       `${port}口岸 指标${ind} 超过阈值（实时监测）`]);
  }
}

export function startLiveSimulator() {
  if (!config.demoLive) {
    console.log("[live] DEMO_LIVE=0，数据活性引擎未启动");
    return;
  }
  console.log("[live] 数据活性引擎已启动（30s 车辆 / 60s 场站 / 5min 消息）");
  // 启动回填：把"今日 0 点到现在"的交通量补齐，保证大屏立即有可信数据
  backfillToday()
    .then((n) => n > 0 && console.log(`[live] 今日回填 ${n} 条车辆记录`))
    .catch(() => {});
  timer30 = setInterval(() => insertVehicle().catch((e) => console.error("[live] vehicle:", e.message)), 30_000);
  timer60 = setInterval(() => fluctuateYards().catch((e) => console.error("[live] yard:", e.message)), 60_000);
  timer5min = setInterval(() => insertMessages().catch((e) => console.error("[live] msg:", e.message)), 300_000);
  insertVehicle().catch(() => {});
}

/** 当日回填：按当前时刻生成符合双峰分布的车辆（每次启动最多补一次/进程） */
async function backfillToday() {
  const [countRows] = await Promise.all([
    query(`SELECT COUNT(*) c FROM biz_vehicle_pass WHERE release_time >= CURDATE()`)
  ]);
  const existing = Number(countRows?.c || 0);
  if (existing >= 120) return 0; // 已有足够当日数据

  const now = new Date();
  const hour = now.getHours();
  const targetTotal = Math.max(120, Math.round(hour * 55)); // 平均每小时约55辆
  let inserted = 0;
  const startHour = 0;

  for (let i = 0; i < targetTotal; i++) {
    // 双峰时刻分布：9-11 高峰 / 15-18 高峰
    const r = Math.random();
    let h;
    if (r < 0.42) h = 8 + Math.floor(Math.random() * 4); // 8-11
    else if (r < 0.84) h = 14 + Math.floor(Math.random() * 5); // 14-18
    else h = Math.floor(Math.random() * 8) + (Math.random() < 0.5 ? 0 : 18); // 其他时段
    h = Math.min(h, Math.max(hour, 1)); // 不超过当前小时
    const d = new Date(now);
    d.setHours(h, Math.floor(Math.random() * 60), 0, 0);
    if (d > now) d.setTime(now.getTime() - Math.floor(Math.random() * 3600000));

    const port = pickPort();
    const ieFlag = Math.random() < 0.55 ? "E" : "I";
    const trade = Math.random() < 0.7 ? "大贸" : "互市";
    const plate = `星${["A", "B", "C", "D", "E"][Math.floor(Math.random() * 5)]}${Math.floor(10000 + Math.random() * 89999)}`;
    const declareNo = `730${port.code.slice(3)}${dt(new Date()).replaceAll("-", "").slice(0, 8)}${String(seq++ % 10000).padStart(4, "0")}`;
    const channel = CHANNEL_BY_PORT[port.code]?.[Math.floor(Math.random() * 2)] || null;
    const bayonet = `7300${Math.floor(10000000000 + Math.random() * 89999999999)}`.slice(0, 14);

    const declare = d;
    const gate1 = new Date(declare.getTime() + gaussian(5, 40) * 60000);
    const gate2 = new Date(gate1.getTime() + gaussian(10, 120) * 60000);
    const yardIn = new Date(gate2.getTime() + gaussian(5, 30) * 60000);
    const check = Math.random() < 0.15 ? new Date(yardIn.getTime() + gaussian(10, 60) * 60000) : null;
    const yardOut = new Date((check || yardIn).getTime() + (check ? gaussian(20, 200) : gaussian(10, 90)) * 60000);
    const release = new Date(Math.min(yardOut.getTime() + gaussian(5, 20) * 60000, now.getTime()));
    const passMinutes = Math.max(1, Math.round((release.getTime() - declare.getTime()) / 60000));
    const over = Math.random() < 0.02 ? (Math.random() < 0.1 ? 48 : 24) : 0;

    await execute(
      `INSERT INTO biz_vehicle_pass
        (plate_no, ie_flag, trade_type, declare_no, port_code, channel_code, bayonet_code,
         declare_time, gate1_time, gate2_time, yard_enter_time, yard_leave_time, check_time,
         release_time, pass_minutes, status, over_flag)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [plate, ieFlag, trade, declareNo, port.code, channel, bayonet,
       dt(declare), dt(gate1), dt(gate2), dt(yardIn), dt(yardOut),
       check ? dt(check) : null, dt(release), passMinutes, over]
    );
    inserted++;
  }
  return inserted;
}

export function stopLiveSimulator() {
  clearInterval(timer30);
  clearInterval(timer60);
  clearInterval(timer5min);
}
