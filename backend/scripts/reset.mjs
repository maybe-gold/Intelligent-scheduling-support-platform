/**
 * 一键重建数据库：执行 01_schema.sql → 02_base.sql → 03_data.sql
 *
 * 连接参数读取顺序：命令行参数 > .env > 默认值
 * 用法：
 *   node scripts/reset.mjs
 *   node scripts/reset.mjs --host 49.233.85.151 --port 3306 --user root --password xxx
 *
 * ⚠ 重建前必须停止后端服务：活性引擎的定时写入会与 03_data.sql 的
 *   显式主键 INSERT 并发冲突（脚本已内置探活检测）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import "dotenv/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
}

const cfg = {
  host: arg("--host", process.env.DB_HOST || "127.0.0.1"),
  port: Number(arg("--port", process.env.DB_PORT || 3306)),
  user: arg("--user", process.env.DB_USER || "root"),
  password: arg("--password", process.env.DB_PASSWORD || "")
};

console.log(`连接 ${cfg.user}@${cfg.host}:${cfg.port} ...`);

// 防呆：后端数据活性引擎每 30s 向 biz_vehicle_pass 插入自增行，
// 若与 03_data.sql 的显式主键并发会撞 ER_DUP_ENTRY，重建前必须先停后端。
const API_PORT = process.env.API_PORT || 8788;
try {
  const probe = await fetch(`http://127.0.0.1:${API_PORT}/sm2/getPublicKey`, {
    signal: AbortSignal.timeout(1500)
  });
  if (probe.ok) {
    console.error(`✗ 检测到后端服务正在运行 (:${API_PORT})，其数据活性引擎会与种子导入并发写表导致主键冲突。`);
    console.error(`  请先停止后端（npm run dev 的进程），再执行 npm run reset。`);
    process.exit(1);
  }
} catch {
  /* 后端未运行，正常继续 */
}

const conn = await mysql.createConnection({
  host: cfg.host,
  port: cfg.port,
  user: cfg.user,
  password: cfg.password,
  multipleStatements: true,
  charset: "utf8mb4"
});

const sqlDir = path.resolve(__dirname, "../sql");
const files = ["01_schema.sql", "02_base.sql", "03_data.sql"];

for (const file of files) {
  const full = path.join(sqlDir, file);
  if (!fs.existsSync(full)) {
    console.warn(`跳过 ${file}（不存在，若是 03 请先运行 node scripts/seed.mjs）`);
    continue;
  }
  const sql = fs.readFileSync(full, "utf-8");
  process.stdout.write(`执行 ${file} (${(sql.length / 1024).toFixed(0)} KB) ... `);
  const t0 = Date.now();
  await conn.query(sql);
  console.log(`完成 (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

// 校验
const [rows] = await conn.query(`
  SELECT 'sys_port' t, COUNT(*) c FROM sys_port
  UNION ALL SELECT 'sys_menu', COUNT(*) FROM sys_menu
  UNION ALL SELECT 'sys_user', COUNT(*) FROM sys_user
  UNION ALL SELECT 'biz_vehicle_pass', COUNT(*) FROM biz_vehicle_pass
  UNION ALL SELECT 'warn_record', COUNT(*) FROM warn_record
  UNION ALL SELECT 'goods_price', COUNT(*) FROM goods_price
  UNION ALL SELECT 'freight_record', COUNT(*) FROM freight_record
`);
console.table(rows);
await conn.end();
console.log("✓ 数据库重建完成");
