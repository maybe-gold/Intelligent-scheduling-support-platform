import { Router } from "express";
import { query, execute } from "../dao/pool.js";

const router = Router();

/** 字典树（登录时全量拉取） */
router.get("/dict/tree", async (req, res, next) => {
  try {
    const groups = await query(`SELECT code, name FROM sys_dict ORDER BY id`);
    const values = await query(
      `SELECT dict_code, code, name FROM sys_dict_value ORDER BY dict_code, sort`
    );
    const map = {};
    values.forEach((v) => {
      (map[v.dict_code] = map[v.dict_code] || []).push({ code: v.code, name: v.name });
    });
    res.ok(groups.map((g) => ({ code: g.code, name: g.name, valueList: map[g.code] || [] })));
  } catch (e) {
    next(e);
  }
});

/** 字典组列表（管理页用，带 id） */
router.get("/dict/list", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT id, code, name FROM sys_dict ORDER BY id`));
  } catch (e) { next(e); }
});

/** 某字典组的值（管理页用，带 id） */
router.get("/dict/values", async (req, res, next) => {
  try {
    const group = await query(`SELECT code FROM sys_dict WHERE id=?`, [req.query.groupId]);
    if (!group.length) return res.ok([]);
    res.ok(await query(
      `SELECT id, dict_code, code, name, sort FROM sys_dict_value WHERE dict_code=? ORDER BY sort, id`,
      [group[0].code]
    ));
  } catch (e) { next(e); }
});

/** 字典组删除（级联删值） */
router.delete("/dict/key/:id", async (req, res, next) => {
  try {
    const g = await query(`SELECT code FROM sys_dict WHERE id=?`, [req.params.id]);
    if (g.length) {
      await execute(`DELETE FROM sys_dict_value WHERE dict_code=?`, [g[0].code]);
      await execute(`DELETE FROM sys_dict WHERE id=?`, [req.params.id]);
    }
    res.ok(true);
  } catch (e) { next(e); }
});

/** 字典值删除 */
router.delete("/dict/value/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM sys_dict_value WHERE id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 字典组新增 */
router.post("/dict/key", async (req, res, next) => {
  try {
    const { code, name } = req.body || {};
    const r = await execute(`INSERT INTO sys_dict (code, name) VALUES (?, ?)`, [code, name]);
    res.ok({ id: r.insertId });
  } catch (e) {
    next(e);
  }
});

/** 字典值新增 */
router.post("/dict/value", async (req, res, next) => {
  try {
    const { dict_code, code, name, sort = 0 } = req.body || {};
    const r = await execute(
      `INSERT INTO sys_dict_value (dict_code, code, name, sort) VALUES (?, ?, ?, ?)`,
      [dict_code, code, name, sort]
    );
    res.ok({ id: r.insertId });
  } catch (e) {
    next(e);
  }
});

/** 字典组更新 */
router.put("/dict/key", async (req, res, next) => {
  try {
    const { id, code, name } = req.body || {};
    await execute(`UPDATE sys_dict SET code=?, name=? WHERE id=?`, [code, name, id]);
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 字典值更新 */
router.put("/dict/value", async (req, res, next) => {
  try {
    const { id, dict_code, code, name, sort } = req.body || {};
    await execute(
      `UPDATE sys_dict_value SET dict_code=?, code=?, name=?, sort=? WHERE id=?`,
      [dict_code, code, name, sort, id]
    );
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

export default router;
