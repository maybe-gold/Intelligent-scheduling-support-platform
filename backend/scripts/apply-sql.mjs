/**
 * 增量 SQL 执行器：向现有库应用一个 .sql 文件（不重建库）
 * 连接参数读取 .env（同 reset.mjs）：DB_HOST/DB_PORT/DB_USER/DB_PASSWORD
 * 用法：node scripts/apply-sql.mjs sql/05_system_menus.sql
 *
 * 按分号拆分逐条执行（本仓库增量脚本不含存储过程/触发器，简单拆分够用）；
 * 每条执行结果打印 OK/行数，任一条失败立即中止。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import "dotenv/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rel = process.argv[2];
if (!rel) {
  console.error("用法：node scripts/apply-sql.mjs <sql文件，相对 backend 根目录>");
  process.exit(1);
}
const file = path.resolve(__dirname, "..", rel);
if (!fs.existsSync(file)) {
  console.error(`文件不存在：${file}`);
  process.exit(1);
}

const cfg = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "smartport_dispatch",
  multipleStatements: false
};

const sql = fs.readFileSync(file, "utf8");
const statements = sql
  .split(";")
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

const conn = await mysql.createConnection(cfg);
console.log(`连接 ${cfg.user}@${cfg.host}:${cfg.port} — 应用 ${rel}（${statements.length} 条语句）`);

let done = 0;
try {
  for (const [i, stmt] of statements.entries()) {
    const head = stmt.replace(/\s+/g, " ").slice(0, 60);
    const [result] = await conn.query(stmt);
    const rows = result.affectedRows != null ? `，影响 ${result.affectedRows} 行` : "";
    console.log(`  [${i + 1}/${statements.length}] OK${rows} — ${head}`);
    done = i + 1;
  }
  console.log("完成 ✓");
} catch (e) {
  console.error(`执行失败于第 ${done + 1} 条：${e.message}`);
  process.exitCode = 1;
} finally {
  await conn.end();
}
