import mysql from "mysql2/promise";
import config from "../config/index.js";

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectTimeout: 10000,
  dateStrings: true // 时间以字符串返回，避免时区换算歧义
});

/**
 * 基础查询：SELECT 为主
 */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/**
 * 分页查询：返回 { content, count }（前端 useRequestList 约定）
 */
export async function queryPage(sql, params, page = 1, size = 20) {
  const p = Math.max(1, Number(page) || 1);
  const s = Math.max(1, Number(size) || 20);
  const countSql = `SELECT COUNT(*) AS cnt FROM (${sql}) t`;
  const [{ cnt }] = await query(countSql, params);
  const rows = await query(
    `${sql} LIMIT ? OFFSET ?`,
    [...params, s, (p - 1) * s]
  );
  return { content: rows, count: cnt };
}

/**
 * 写操作：INSERT / UPDATE / DELETE
 */
export async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/** 简单健康检查 */
export async function ping() {
  const rows = await query("SELECT 1 AS ok");
  return rows[0]?.ok === 1;
}
