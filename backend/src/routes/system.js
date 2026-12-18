import { Router } from "express";
import { query, queryPage, execute } from "../dao/pool.js";
import { decrypt, sha256 } from "../libs/sm2.js";

/** 扁平行 → 树（children 命名，供 a-tree 使用） */
function buildTreeFlat(rows) {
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

const router = Router();

/** 用户分页（系统管理） */
router.get("/user/page", async (req, res, next) => {
  try {
    const { username, true_name, org_code, page = 1, size = 20 } = req.query;
    let sql = `SELECT u.id, u.username, u.true_name, u.sex, u.phone, u.pic, u.org_code, u.dept_id, u.status, u.created_at
                 FROM sys_user u WHERE 1=1`;
    const params = [];
    if (username) { sql += ` AND u.username LIKE ?`; params.push(`%${username}%`); }
    if (true_name) { sql += ` AND u.true_name LIKE ?`; params.push(`%${true_name}%`); }
    if (org_code) { sql += ` AND u.org_code = ?`; params.push(org_code); }
    sql += ` ORDER BY u.id`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});

/** 用户详情 */
router.get("/user/:id", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, username, true_name, sex, phone, pic, org_code, dept_id, status, created_at
         FROM sys_user WHERE id = ?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});

/** 用户新增 */
router.post("/user", async (req, res, next) => {
  try {
    const { username, true_name, sex, phone, pic, org_code, dept_id, role_ids = [] } = req.body || {};
    const r = await execute(
      `INSERT INTO sys_user (username, password_hash, true_name, sex, phone, pic, org_code, dept_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [username, sha256("123456"), true_name, sex ?? 1, phone ?? null, pic ?? null, org_code ?? null, dept_id ?? null]
    );
    for (const rid of role_ids) {
      await execute(`INSERT INTO sys_user_role (user_id, role_id) VALUES (?, ?)`, [r.insertId, rid]);
    }
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});

/** 用户更新 */
router.put("/user/:id", async (req, res, next) => {
  try {
    const { true_name, sex, phone, pic, org_code, dept_id, status, role_ids } = req.body || {};
    await execute(
      `UPDATE sys_user SET true_name=?, sex=?, phone=?, pic=?, org_code=?, dept_id=?, status=?
       WHERE id=?`,
      [true_name, sex ?? 1, phone ?? null, pic ?? null, org_code ?? null, dept_id ?? null, status ?? 1, req.params.id]
    );
    if (Array.isArray(role_ids)) {
      await execute(`DELETE FROM sys_user_role WHERE user_id=?`, [req.params.id]);
      for (const rid of role_ids) {
        await execute(`INSERT INTO sys_user_role (user_id, role_id) VALUES (?, ?)`, [req.params.id, rid]);
      }
    }
    res.ok(true);
  } catch (e) { next(e); }
});

/** 用户删除 */
router.delete("/user/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM sys_user WHERE id=?`, [req.params.id]);
    await execute(`DELETE FROM sys_user_role WHERE user_id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 重置密码 */
router.put("/user/resetPassword/:id", async (req, res, next) => {
  try {
    await execute(`UPDATE sys_user SET password_hash=? WHERE id=?`, [sha256("123456"), req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 修改密码（SM2 密文） */
router.post("/user/updatePassword", async (req, res, next) => {
  try {
    const { userId, oldPassword, newPassword } = req.body || {};
    const oldPlain = decrypt(oldPassword);
    const newPlain = decrypt(newPassword);
    if (!oldPlain || !newPlain) return res.fail("900003", "密码解密失败");
    const rows = await query(`SELECT password_hash FROM sys_user WHERE id=?`, [userId]);
    if (!rows.length) return res.fail(404, "用户不存在");
    if (rows[0].password_hash !== sha256(oldPlain)) {
      return res.fail("900004", "原密码错误");
    }
    await execute(`UPDATE sys_user SET password_hash=? WHERE id=?`, [sha256(newPlain), userId]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 用户授权口岸 */
router.get("/user/portPermissions", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.code AS portNo, p.name AS portName
         FROM sys_port p
         JOIN sys_user_port up ON up.port_code = p.code
        WHERE up.user_id = ?`, [req.user.userId]);
    res.ok(rows);
  } catch (e) { next(e); }
});

/** 查询用户已分配角色 */
router.get("/user/roles", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT role_id FROM sys_user_role WHERE user_id = ?`, [req.query.userId]
    );
    res.ok(rows.map((r) => r.role_id));
  } catch (e) { next(e); }
});

/** 部门-用户树（调度下发选人用） */
router.get("/user/deptUserTree", async (req, res, next) => {
  try {
    const depts = await query(`SELECT id, parent_id, name FROM sys_dept ORDER BY id`);
    const users = await query(
      `SELECT id, username, true_name, dept_id FROM sys_user WHERE status = 1 ORDER BY id`);
    const map = new Map();
    depts.forEach((d) => map.set(d.id, { key: `d-${d.id}`, title: d.name, children: [] }));
    users.forEach((u) => {
      const node = { key: `u-${u.id}`, title: u.true_name || u.username, isLeaf: true, id: u.id };
      const dept = map.get(u.dept_id);
      if (dept) dept.children.push(node);
    });
    const roots = [];
    depts.forEach((d) => {
      const node = map.get(d.id);
      const parent = map.get(d.parent_id);
      if (parent) parent.children.push(node);
      else roots.push(node);
    });
    res.ok(roots);
  } catch (e) { next(e); }
});

/** 角色菜单树（授权弹窗：含父级全量树，扁平返回即可，前端按 childrenList 建树） */
router.get("/menu/all", async (req, res, next) => {
  try {
    const rows = await query(`SELECT id, parent_id, name, url, type FROM sys_menu ORDER BY sort, id`);
    res.ok(buildTreeFlat(rows));
  } catch (e) { next(e); }
});

/** 查询角色已授权菜单 id */
router.get("/role/menus", async (req, res, next) => {
  try {
    const rows = await query(`SELECT menu_id FROM sys_role_menu WHERE role_id=?`, [req.query.roleId]);
    res.ok(rows.map((r) => r.menu_id));
  } catch (e) { next(e); }
});

/** 保存角色菜单授权（覆盖式，自动补齐父级） */
router.put("/role/:id/menus", async (req, res, next) => {
  try {
    const { menu_ids = [] } = req.body || {};
    const withParents = new Set(menu_ids.map(Number));
    const all = await query(`SELECT id, parent_id FROM sys_menu`);
    const map = new Map(all.map((r) => [r.id, r.parent_id]));
    for (const mid of [...withParents]) {
      let p = map.get(mid);
      while (p && p !== 0 && !withParents.has(p)) {
        withParents.add(p);
        p = map.get(p);
      }
    }
    await execute(`DELETE FROM sys_role_menu WHERE role_id=?`, [req.params.id]);
    for (const mid of withParents) {
      await execute(`INSERT INTO sys_role_menu (role_id, menu_id) VALUES (?, ?)`, [req.params.id, mid]);
    }
    res.ok(true);
  } catch (e) { next(e); }
});

/** 角色列表 */
router.get("/role", async (req, res, next) => {
  try {
    res.ok(await query(`SELECT r.id, r.code, r.name, r.note FROM sys_role r ORDER BY r.id`));
  } catch (e) { next(e); }
});

/** 角色新增/更新/删除 */
router.post("/role", async (req, res, next) => {
  try {
    const { code, name, note, menu_ids = [] } = req.body || {};
    const r = await execute(`INSERT INTO sys_role (code, name, note) VALUES (?, ?, ?)`, [code, name, note ?? null]);
    for (const mid of menu_ids) {
      await execute(`INSERT INTO sys_role_menu (role_id, menu_id) VALUES (?, ?)`, [r.insertId, mid]);
    }
    res.ok({ id: r.insertId });
  } catch (e) { next(e); }
});
router.put("/role/:id", async (req, res, next) => {
  try {
    const { code, name, note, menu_ids } = req.body || {};
    await execute(`UPDATE sys_role SET code=?, name=?, note=? WHERE id=?`, [code, name, note ?? null, req.params.id]);
    if (Array.isArray(menu_ids)) {
      await execute(`DELETE FROM sys_role_menu WHERE role_id=?`, [req.params.id]);
      for (const mid of menu_ids) {
        await execute(`INSERT INTO sys_role_menu (role_id, menu_id) VALUES (?, ?)`, [req.params.id, mid]);
      }
    }
    res.ok(true);
  } catch (e) { next(e); }
});
router.delete("/role/:id", async (req, res, next) => {
  try {
    await execute(`DELETE FROM sys_role WHERE id=?`, [req.params.id]);
    await execute(`DELETE FROM sys_role_menu WHERE role_id=?`, [req.params.id]);
    await execute(`DELETE FROM sys_user_role WHERE role_id=?`, [req.params.id]);
    res.ok(true);
  } catch (e) { next(e); }
});

/** 操作日志分页 */
router.get("/operateLog", async (req, res, next) => {
  try {
    const { user_name, page = 1, size = 20 } = req.query;
    let sql = `SELECT * FROM sys_log WHERE 1=1`;
    const params = [];
    if (user_name) { sql += ` AND user_name LIKE ?`; params.push(`%${user_name}%`); }
    sql += ` ORDER BY id DESC`;
    res.ok(await queryPage(sql, params, page, size));
  } catch (e) { next(e); }
});
router.get("/operateLog/:id", async (req, res, next) => {
  try {
    const rows = await query(`SELECT * FROM sys_log WHERE id=?`, [req.params.id]);
    res.ok(rows[0] || null);
  } catch (e) { next(e); }
});

export default router;
