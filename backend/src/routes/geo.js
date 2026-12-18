import { Router } from "express";
import { query, execute } from "../dao/pool.js";

// 电子围栏：智慧地图模块绘制，作为在途监管模块的预警围栏来源
const router = Router();

/** 解析 points_json → number[][]（容错：脏数据返回空数组） */
function parsePoints(raw) {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/** 校验顶点数组：每项必须是 [数字, 数字]（脏点会让前端渲染崩溃，入库前挡住） */
function validPoints(points) {
  return (
    Array.isArray(points) &&
    points.length >= 3 &&
    points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        Number.isFinite(Number(p[0])) &&
        Number.isFinite(Number(p[1]))
    )
  );
}

/** 围栏列表（倒序） */
router.get("/geo/fence", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, name, enabled, points_json, create_time, update_time FROM geo_fence ORDER BY update_time DESC, id DESC`
    );
    res.ok(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        enabled: !!r.enabled,
        points: parsePoints(r.points_json),
        create_time: r.create_time,
        update_time: r.update_time
      }))
    );
  } catch (e) {
    next(e);
  }
});

/** 新建围栏 */
router.post("/geo/fence", async (req, res, next) => {
  try {
    const { name, points, enabled = 1 } = req.body || {};
    if (!name || !validPoints(points)) {
      return res.fail("900001", "围栏名称或顶点（至少 3 个 [经度,纬度] 数字对）缺失");
    }
    const result = await execute(
      `INSERT INTO geo_fence (name, enabled, points_json) VALUES (?, ?, ?)`,
      [name, enabled ? 1 : 0, JSON.stringify(points)]
    );
    res.ok({ id: result.insertId });
  } catch (e) {
    next(e);
  }
});

/** 更新围栏（名称 / 启停 / 顶点，按传入字段增量更新） */
router.put("/geo/fence/:id", async (req, res, next) => {
  try {
    const { name, points, enabled } = req.body || {};
    const row = await query(`SELECT id FROM geo_fence WHERE id = ?`, [req.params.id]);
    if (!row.length) return res.fail("900002", "围栏不存在");
    if (Array.isArray(points)) {
      if (!validPoints(points)) return res.fail("900001", "围栏顶点至少 3 个 [经度,纬度] 数字对");
      await execute(`UPDATE geo_fence SET points_json = ? WHERE id = ?`, [
        JSON.stringify(points),
        req.params.id
      ]);
    }
    if (typeof name === "string" && name.trim()) {
      await execute(`UPDATE geo_fence SET name = ? WHERE id = ?`, [name.trim(), req.params.id]);
    }
    if (enabled !== undefined) {
      await execute(`UPDATE geo_fence SET enabled = ? WHERE id = ?`, [
        enabled ? 1 : 0,
        req.params.id
      ]);
    }
    res.ok({ id: Number(req.params.id) });
  } catch (e) {
    next(e);
  }
});

/** 删除围栏 */
router.delete("/geo/fence/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM geo_fence WHERE id = ?`, [req.params.id]);
    res.ok({ id: Number(req.params.id) });
  } catch (e) {
    next(e);
  }
});

export default router;
