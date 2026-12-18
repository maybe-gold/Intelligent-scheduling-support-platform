import { execute, query } from "../dao/pool.js";

/**
 * 演示数据保鲜：freight_record 按日补齐到今天。
 *
 * 背景：滚动窗口统计（近 14/30 天）依赖最近日期的数据；种子数据止于构建日，
 * 随日期推移窗口逐渐落空（货运高峰趋势等图表变空）。
 * 本模块在后端启动与每日定时把缺失日期按种子期基线 ± 随机波动补齐，
 * 保证演示站的滚动统计永远有数据、且与历史数据观感一致。
 *
 * 幂等：先查已有日期再插缺失日期，重复执行不会产生重复行。
 */

// 各口岸 × 方向的日均基线（取自种子期 2025-12 ~ 2026-11 实测均值）
const BASE = [
  ["XSBL", "I", 691, 43, 33, 171.0, 10.1, 21.9],
  ["XSBL", "E", 738, 45, 33, 177.5, 9.9, 22.4],
  ["XSMG", "I", 4366, 269, 200, 177.3, 9.8, 23.4],
  ["XSMG", "E", 4629, 274, 206, 181.1, 10.3, 23.1],
  ["XSQY", "I", 9421, 559, 420, 177.2, 10.1, 22.5],
  ["XSQY", "E", 9457, 559, 417, 182.6, 10.0, 21.5],
  ["XSSZ", "I", 293, 18, 13, 180.3, 9.6, 23.3],
  ["XSSZ", "E", 299, 18, 14, 178.8, 9.5, 23.3],
  ["XSTQ", "I", 223, 14, 10, 182.7, 9.8, 23.1],
  ["XSTQ", "E", 212, 13, 10, 181.0, 10.3, 22.6],
  ["XSWC", "I", 4531, 275, 206, 179.6, 10.0, 23.4],
  ["XSWC", "E", 4315, 269, 204, 184.5, 10.1, 23.0],
  ["XSXY", "I", 3432, 207, 156, 179.0, 10.0, 22.0],
  ["XSXY", "E", 3241, 197, 148, 176.3, 10.0, 22.3],
  ["XSYG", "I", 1104, 68, 51, 182.3, 9.8, 22.6],
  ["XSYG", "E", 1109, 67, 51, 173.4, 9.9, 22.2],
];

const LOOKBACK_CAP_DAYS = 45; // 长期未启动时最多回补天数，防一次性巨量插入
const SEED_TIMER_INTERVAL = 6 * 3600 * 1000; // 每 6 小时补一次（跨天自动生效）

const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** 基线 ± 随机波动（比例波动，保留观感） */
function jitter(base, pct = 0.12) {
  return base * (1 - pct / 2 + Math.random() * pct);
}

export async function ensureRecentFreightDays() {
  const [row] = await query(
    `SELECT MAX(date) AS max_date FROM freight_record`
  );
  if (!row?.max_date) return; // 空表：交给初始种子流程（03_data.sql），不做全量生成

  const today = new Date();
  const maxDate = new Date(`${row.max_date}T00:00:00`);
  const capStart = new Date(today);
  capStart.setDate(capStart.getDate() - LOOKBACK_CAP_DAYS);
  const from = maxDate < capStart ? capStart : new Date(maxDate.getTime() + 86400000);
  if (from > today) return;

  // 已有日期集合（幂等：跳过已补日期）
  const fromStr = fmtDate(from);
  const have = new Set(
    (
      await query(
        `SELECT DISTINCT date FROM freight_record WHERE date >= ?`,
        [fromStr]
      )
    ).map((r) => fmtDate(new Date(r.date)))
  );

  let inserted = 0;
  for (let d = new Date(from); d <= today; d.setDate(d.getDate() + 1)) {
    const dateStr = fmtDate(d);
    if (have.has(dateStr)) continue;
    const values = BASE.map(
      ([port, dir, cargo, veh, loaded, pass, chk, hit]) => {
        const vehicles = Math.max(1, Math.round(jitter(veh)));
        const loadedVehicles = Math.min(
          vehicles,
          Math.round(jitter((loaded / veh) * vehicles)),
        );
        return [
          dateStr,
          port,
          dir,
          Math.round(jitter(cargo)),
          loadedVehicles,
          vehicles,
          Math.round(jitter(pass, 0.06) * 10) / 10,
          Math.round(jitter(chk, 0.15) * 10) / 10,
          Math.round(jitter(hit, 0.15) * 10) / 10,
        ];
      },
    );
    await execute(
      `INSERT INTO freight_record
         (date, port_code, direction, cargo_volume, loaded_vehicles, vehicles, passage_minutes, check_rate, hit_rate)
       VALUES ${values.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
      values.flat(),
    );
    inserted++;
  }
  if (inserted) {
    console.log(
      `[freight-seed] 已补齐 ${inserted} 天演示数据（${fromStr} → ${fmtDate(today)}）`
    );
  }
}

export function startFreightSeedTimer() {
  void ensureRecentFreightDays().catch((e) =>
    console.error(`[freight-seed] 补齐失败：${e?.message}`)
  );
  setInterval(() => {
    void ensureRecentFreightDays().catch((e) =>
      console.error(`[freight-seed] 补齐失败：${e?.message}`)
    );
  }, SEED_TIMER_INTERVAL);
}
