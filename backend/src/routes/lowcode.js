import { Router } from "express";
import { query, execute } from "../dao/pool.js";

const router = Router();

/** 表单列表（倒序） */
router.get("/lowcode/forms", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, name, schema_json, create_time, update_time FROM lowcode_form ORDER BY update_time DESC, id DESC`
    );
    res.ok(
      rows.map((r) => {
        let mode = "form";
        try {
          mode = JSON.parse(r.schema_json)?.mode || "form";
        } catch {
          mode = "form";
        }
        return { id: r.id, name: r.name, mode, create_time: r.create_time, update_time: r.update_time };
      })
    );
  } catch (e) {
    next(e);
  }
});

/** 新建表单 */
router.post("/lowcode/forms", async (req, res, next) => {
  try {
    const { name, schema } = req.body || {};
    if (!name || !schema) return res.fail("900001", "缺少表单名称或结构");
    const result = await execute(
      `INSERT INTO lowcode_form (name, schema_json) VALUES (?, ?)`,
      [name, JSON.stringify(schema)]
    );
    res.ok({ id: result.insertId });
  } catch (e) {
    next(e);
  }
});

/** 表单详情（含 schema） */
router.get("/lowcode/forms/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM lowcode_form WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.fail(404, "表单不存在");
    const row = rows[0];
    let schema = null;
    try {
      schema = JSON.parse(row.schema_json);
    } catch {
      schema = null;
    }
    res.ok({ ...row, schema_json: undefined, schema });
  } catch (e) {
    next(e);
  }
});

/** 更新表单 */
router.put("/lowcode/forms/:id", async (req, res, next) => {
  try {
    const { name, schema } = req.body || {};
    if (!name || !schema) return res.fail("900001", "缺少表单名称或结构");
    await execute(
      `UPDATE lowcode_form SET name = ?, schema_json = ? WHERE id = ?`,
      [name, JSON.stringify(schema), req.params.id]
    );
    res.ok({ id: Number(req.params.id) });
  } catch (e) {
    next(e);
  }
});

/** 删除表单（级联删提交数据） */
router.delete("/lowcode/forms/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM lowcode_form_data WHERE form_id = ?`, [req.params.id]);
    await execute(`DELETE FROM lowcode_form WHERE id = ?`, [req.params.id]);
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 提交表单数据 */
router.post("/lowcode/forms/:id/submit", async (req, res, next) => {
  try {
    const { data } = req.body || {};
    if (!data) return res.fail("900001", "缺少提交数据");
    const [form] = await query(`SELECT id FROM lowcode_form WHERE id = ?`, [req.params.id]);
    if (!form) return res.fail(404, "表单不存在");
    const result = await execute(
      `INSERT INTO lowcode_form_data (form_id, data_json) VALUES (?, ?)`,
      [req.params.id, JSON.stringify(data)]
    );
    res.ok({ id: result.insertId });
  } catch (e) {
    next(e);
  }
});

/** 提交记录（倒序） */
router.get("/lowcode/forms/:id/submissions", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, data_json, create_time FROM lowcode_form_data
        WHERE form_id = ? ORDER BY id DESC LIMIT 100`,
      [req.params.id]
    );
    res.ok(
      rows.map((r) => {
        let data = null;
        try {
          data = JSON.parse(r.data_json);
        } catch {
          data = null;
        }
        return { id: r.id, data, create_time: r.create_time };
      })
    );
  } catch (e) {
    next(e);
  }
});

export default router;
