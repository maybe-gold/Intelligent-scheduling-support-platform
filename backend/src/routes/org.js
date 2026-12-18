import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";

const router = Router();

/** 部门树 */
router.get("/department/treeList", async (req, res, next) => {
  try {
    const rows = await query(`SELECT id, parent_id, name, code FROM sys_dept ORDER BY id`);
    res.ok(buildTree(rows));
  } catch (e) { next(e); }
});

/** 部门全量列表 */
router.get("/department/listAll", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT id, parent_id, name, code FROM sys_dept ORDER BY id`));
  } catch (e) { next(e); }
});

/** 部门新增 */
router.post("/department/add", async (req, res, next) => {
  try {
    const { parent_id = 0, name, code } = req.body || {};
    const r = await execute(
      `INSERT INTO sys_dept (parent_id, name, code) VALUES (?, ?, ?)`,
      [parent_id, name, code || null]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});

/** 部门更新 */
router.post("/department/update", async (req, res, next) => {
  try {
    const { id, parent_id = 0, name, code } = req.body || {};
    await execute(
      `UPDATE sys_dept SET parent_id=?, name=?, code=? WHERE id=?`,
      [parent_id, name, code || null, id]
    );
    res.ok(true);
  } catch (e) { next(e); }
});

/** 部门删除（支持逗号分隔批量） */
router.get("/department/delete/:idstring", async (req, res, next) => {
  try {
    const ids = String(req.params.idstring).split(",").filter(Boolean);
    for (const id of ids) {
      // 有子部门或挂了用户的不允许删
      const children = await query(`SELECT id FROM sys_dept WHERE parent_id=?`, [id]);
      const users = await query(`SELECT id FROM sys_user WHERE dept_id=?`, [id]);
      if (children.length || users.length) {
        return res.fail(500, "存在子部门或在职用户，无法删除");
      }
      await execute(`DELETE FROM sys_dept WHERE id=?`, [id]);
    }
    res.ok(true);
  } catch (e) { next(e); }
});

/** 口岸-通道两级树 */
router.get("/port-channel/tree", async (req, res, next) => {
  try {
    const ports = await query(`SELECT code, name, city_adcode, design_capacity, channel_count, status FROM sys_port ORDER BY design_capacity DESC`);
    const channels = await query(`SELECT id, code, port_code, name, direction, lane_count FROM biz_channel ORDER BY code`);
    const tree = ports.map((p) => ({
      type: "PORT",
      code: p.code,
      name: p.name,
      designCapacity: p.design_capacity,
      channelCount: p.channel_count,
      status: p.status,
      children: channels
        .filter((c) => c.port_code === p.code)
        .map((c) => ({
          type: "CHANNEL",
          id: c.id,
          code: c.code,
          name: c.name,
          direction: c.direction,
          laneCount: c.lane_count,
          parentCode: p.code
        }))
    }));
    res.ok(tree);
  } catch (e) { next(e); }
});

/** 按类型查口岸列表（下拉用） */
router.get("/port/listByType", async (req, res, next) => {
  try {
    const { portType = "" } = req.query;
    const rows = await query(
      `SELECT code AS portNo, name AS portName, port_type FROM sys_port
        WHERE (? = '' OR port_type = ?) ORDER BY design_capacity DESC`,
      [portType, portType]
    );
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 口岸新增 */
router.post("/port-channel/port/add", async (req, res, next) => {
  try {
    const { code, name, city_adcode, lon, lat, port_type = "公路", design_capacity = 0, channel_count = 0 } = req.body || {};
    const r = await execute(
      `INSERT INTO sys_port (code, name, city_adcode, lon, lat, port_type, design_capacity, channel_count, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [code, name, city_adcode || null, lon || null, lat || null, port_type, design_capacity, channel_count]
    );
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});

/** 通道新增 */
router.post("/port-channel/channel/add", async (req, res, next) => {
  try {
    const { code, port_code, name, direction = "I", lane_count = 2 } = req.body || {};
    const r = await execute(
      `INSERT INTO biz_channel (code, port_code, name, direction, lane_count) VALUES (?, ?, ?, ?, ?)`,
      [code, port_code, name, direction, lane_count]
    );
    await execute(`UPDATE sys_port SET channel_count = (SELECT COUNT(*) FROM biz_channel WHERE port_code=?) WHERE code=?`, [port_code, port_code]);
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});

/** 口岸/通道更新 */
router.post("/port-channel/update", async (req, res, next) => {
  try {
    const { type, id, code, name, direction, lane_count, design_capacity, port_type } = req.body || {};
    if (type === "PORT") {
      await execute(
        `UPDATE sys_port SET code=?, name=?, design_capacity=?, port_type=? WHERE code=?`,
        [code, name, design_capacity ?? 0, port_type ?? "公路", id]
      );
    } else {
      await execute(
        `UPDATE biz_channel SET code=?, name=?, direction=?, lane_count=? WHERE id=?`,
        [code, name, direction ?? "I", lane_count ?? 2, id]
      );
    }
    res.ok(true);
  } catch (e) { next(e); }
});

/** 口岸/通道删除（逗号分隔） */
router.get("/port-channel/delete/:idstring", async (req, res, next) => {
  try {
    // 格式：PORT:XSMG,CHANNEL:5
    const parts = String(req.params.idstring).split(",").filter(Boolean);
    for (const p of parts) {
      const [type, key] = p.split(":");
      if (type === "PORT") {
        const ch = await query(`SELECT id FROM biz_channel WHERE port_code=?`, [key]);
        if (ch.length) return res.fail(500, "该口岸下存在通道，无法删除");
        await execute(`DELETE FROM sys_port WHERE code=?`, [key]);
      } else {
        await execute(`DELETE FROM biz_channel WHERE id=?`, [key]);
      }
    }
    res.ok(true);
  } catch (e) { next(e); }
});

function buildTree(rows) {
  const map = new Map();
  const roots = [];
  rows.forEach((r) => map.set(r.id, { ...r, children: [] }));
  map.forEach((n) => {
    const p = map.get(n.parent_id);
    if (p) p.children.push(n);
    else roots.push(n);
  });
  const clean = (n) => {
    if (!n.children.length) delete n.children;
    else n.children.forEach(clean);
  };
  roots.forEach(clean);
  return roots;
}

export default router;
