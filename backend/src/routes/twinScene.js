import { Router } from "express";
import { query, execute } from "../dao/pool.js";

const router = Router();

/** 获取场景配置（单场景简化：始终返回最新一条；无配置时返回 null） */
router.get("/twin-scene", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, name, center_lng, center_lat, span_deg, models_json, updated_at
         FROM twin_scene ORDER BY id DESC LIMIT 1`
    );
    const row = rows[0];
    if (!row) return res.ok(null);
    let models = [];
    try {
      models = JSON.parse(row.models_json || "[]");
    } catch {
      models = [];
    }
    res.ok({ ...row, models });
  } catch (e) {
    next(e);
  }
});

/** 保存场景配置（覆盖最新一条；不存在则插入） */
router.put("/twin-scene", async (req, res, next) => {
  try {
    const { name, center_lng, center_lat, span_deg, models } = req.body || {};
    if (
      center_lng === undefined ||
      center_lat === undefined ||
      span_deg === undefined ||
      !Array.isArray(models)
    )
      return res.fail("900001", "缺少场景参数");
    const modelsJson = JSON.stringify(models);
    const params = [
      String(name || "未命名场景").slice(0, 64),
      Number(center_lng),
      Number(center_lat),
      Number(span_deg),
      modelsJson,
    ];
    const rows = await query(`SELECT id FROM twin_scene ORDER BY id DESC LIMIT 1`);
    if (rows[0]) {
      await execute(
        `UPDATE twin_scene SET name=?, center_lng=?, center_lat=?, span_deg=?, models_json=? WHERE id=?`,
        [...params, rows[0].id]
      );
    } else {
      await execute(
        `INSERT INTO twin_scene (name, center_lng, center_lat, span_deg, models_json)
         VALUES (?, ?, ?, ?, ?)`,
        params
      );
    }
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

export default router;
