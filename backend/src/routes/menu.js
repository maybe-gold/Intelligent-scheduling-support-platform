import { Router } from "express";
import { query, execute } from "../dao/pool.js";

const router = Router();

/** 当前用户菜单树（url 必须与前端 route path 一致） */
router.get("/menu/userMenu", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT m.id, m.parent_id, m.name, m.url, m.icon, m.sort, m.type, m.perms_code
         FROM sys_menu m
         JOIN sys_role_menu rm ON rm.menu_id = m.id
         JOIN sys_user_role ur ON ur.role_id = rm.role_id
        WHERE ur.user_id = ? AND m.type = 'menu'
        ORDER BY m.sort, m.id`,
      [req.user.userId]
    );
    res.ok({ menus: buildTree(rows) });
  } catch (e) {
    next(e);
  }
});

/** 当前用户按钮权限点 */
router.get("/menu/userPointList", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT DISTINCT m.perms_code, m.name
         FROM sys_menu m
         JOIN sys_role_menu rm ON rm.menu_id = m.id
         JOIN sys_user_role ur ON ur.role_id = rm.role_id
        WHERE ur.user_id = ? AND m.type = 'button' AND m.perms_code IS NOT NULL`,
      [req.user.userId]
    );
    res.ok(rows);
  } catch (e) {
    next(e);
  }
});

/** 菜单管理：全量树 */
router.get("/menu", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT * FROM sys_menu ORDER BY sort, id`
    );
    res.ok(buildTree(rows));
  } catch (e) {
    next(e);
  }
});

/** 菜单新增 */
router.post("/menu", async (req, res, next) => {
  try {
    const { parent_id = 0, name, url, icon, sort = 0, type = "menu", perms_code } = req.body || {};
    const result = await execute(
      `INSERT INTO sys_menu (parent_id, name, url, icon, sort, type, perms_code)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [parent_id, name, url, icon, sort, type, perms_code || null]
    );
    res.ok({ id: result.insertId });
  } catch (e) {
    next(e);
  }
});

/** 菜单更新 */
router.put("/menu/:id", async (req, res, next) => {
  try {
    const { parent_id, name, url, icon, sort, type, perms_code } = req.body || {};
    await execute(
      `UPDATE sys_menu SET parent_id=?, name=?, url=?, icon=?, sort=?, type=?, perms_code=?
       WHERE id=?`,
      [parent_id ?? 0, name, url, icon ?? null, sort ?? 0, type ?? "menu", perms_code ?? null, req.params.id]
    );
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 菜单删除（递归删除子级） */
router.delete("/menu/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const collectIds = async (pid, acc = []) => {
      acc.push(pid);
      const children = await query(`SELECT id FROM sys_menu WHERE parent_id=?`, [pid]);
      for (const c of children) await collectIds(c.id, acc);
      return acc;
    };
    const ids = await collectIds(id);
    for (const mid of ids) {
      await execute(`DELETE FROM sys_menu WHERE id=?`, [mid]);
      await execute(`DELETE FROM sys_role_menu WHERE menu_id=?`, [mid]);
    }
    res.ok(true);
  } catch (e) {
    next(e);
  }
});

/** 树构建：rows → {name,url,icon,childrenList}（原前端结构） */
function buildTree(rows) {
  const map = new Map();
  const roots = [];
  rows.forEach((r) =>
    map.set(r.id, {
      id: r.id,
      parent_id: r.parent_id,
      name: r.name,
      url: r.url,
      icon: r.icon,
      sort: r.sort,
      type: r.type,
      perms_code: r.perms_code,
      childrenList: []
    })
  );
  map.forEach((node) => {
    const parent = map.get(node.parent_id);
    if (parent) parent.childrenList.push(node);
    else roots.push(node);
  });
  // 递归清空空 childrenList（与原后端行为一致：叶子无 childrenList 键或空）
  const clean = (node) => {
    if (node.childrenList.length === 0) delete node.childrenList;
    else node.childrenList.forEach(clean);
  };
  roots.forEach(clean);
  return roots;
}

export default router;
