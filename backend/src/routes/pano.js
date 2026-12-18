import { Router } from "express";
import { query, execute } from "../dao/pool.js";

const router = Router();

/** 场景标点列表（数组返回） */
router.get("/pano/markers", async (req, res, next) => {
  try {
    const scene = String(req.query.scene || "");
    if (!scene) return res.ok([]);
    const rows = await query(
      `SELECT id, scene_key, yaw, pitch, label, create_time FROM pano_marker
        WHERE scene_key = ? ORDER BY id`,
      [scene]
    );
    res.ok(rows);
  } catch (e) {
    next(e);
  }
});

/** 新增标点 */
router.post("/pano/markers", async (req, res, next) => {
  try {
    const { scene, yaw, pitch, label } = req.body || {};
    if (!scene || yaw === undefined || pitch === undefined)
      return res.fail("900001", "缺少场景或坐标");
    const result = await execute(
      `INSERT INTO pano_marker (scene_key, yaw, pitch, label) VALUES (?, ?, ?, ?)`,
      [scene, Number(yaw), Number(pitch), label || "标记"]
    );
    res.ok({ id: result.insertId, scene_key: scene, yaw: Number(yaw), pitch: Number(pitch), label: label || "标记" });
  } catch (e) {
    next(e);
  }
});

/** 更新标点（名称 / 坐标微调） */
router.put("/pano/markers/:id", async (req, res, next) => {
  try {
    const { label, yaw, pitch } = req.body || {};
    const sets = [];
    const params = [];
    if (label !== undefined) { sets.push("label = ?"); params.push(label); }
    if (yaw !== undefined) { sets.push("yaw = ?"); params.push(Number(yaw)); }
    if (pitch !== undefined) { sets.push("pitch = ?"); params.push(Number(pitch)); }
    if (!sets.length) return res.fail("900001", "无更新内容");
    params.push(req.params.id);
    await execute(`UPDATE pano_marker SET ${sets.join(", ")} WHERE id = ?`, params);
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 删除单个标点 */
router.delete("/pano/markers/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM pano_marker WHERE id = ?`, [req.params.id]);
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

export default router;
