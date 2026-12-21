-- 存量库增量补丁：系统管理新增 角色管理(72)/操作日志(73)/字典管理(74)
-- 与 02_base.sql 保持同步维护；幂等（重复执行安全）。
-- 执行方式：node scripts/apply-sql.mjs sql/05_system_menus.sql

-- 清掉旧的同 id 菜单与按钮权限点（幂等前提；先清授权行再删菜单，防孤儿）
DELETE FROM sys_role_menu WHERE menu_id IN (72, 73, 74);
DELETE FROM sys_role_menu WHERE menu_id IN (
  SELECT id FROM sys_menu WHERE perms_code IN (
    'ROLELIST_ADD', 'ROLELIST_EDIT', 'ROLELIST_DELETE',
    'DICTLIST_ADD', 'DICTLIST_EDIT', 'DICTLIST_DELETE'
  )
);
DELETE FROM sys_menu WHERE id IN (72, 73, 74);
DELETE FROM sys_menu WHERE perms_code IN (
  'ROLELIST_ADD', 'ROLELIST_EDIT', 'ROLELIST_DELETE',
  'DICTLIST_ADD', 'DICTLIST_EDIT', 'DICTLIST_DELETE'
);

INSERT INTO sys_menu (id, parent_id, name, url, icon, sort, type) VALUES
(72, 70, '角色管理', '/systemManage/roleList', 'TeamOutlined', 2, 'menu'),
(73, 70, '操作日志', '/systemManage/operateLog', 'FileTextOutlined', 3, 'menu'),
(74, 70, '字典管理', '/systemManage/dictList', 'BookOutlined', 4, 'menu');

INSERT INTO sys_menu (parent_id, name, url, type, perms_code) VALUES
(72, '角色管理-新增', '/systemManage/roleList', 'button', 'ROLELIST_ADD'),
(72, '角色管理-编辑', '/systemManage/roleList', 'button', 'ROLELIST_EDIT'),
(72, '角色管理-删除', '/systemManage/roleList', 'button', 'ROLELIST_DELETE'),
(74, '字典管理-新增', '/systemManage/dictList', 'button', 'DICTLIST_ADD'),
(74, '字典管理-编辑', '/systemManage/dictList', 'button', 'DICTLIST_EDIT'),
(74, '字典管理-删除', '/systemManage/dictList', 'button', 'DICTLIST_DELETE');

-- 角色授权：管理员(1)补全菜单与按钮权限点；调度员(2)/观察员(3)维持无系统管理
INSERT INTO sys_role_menu (role_id, menu_id)
SELECT 1, id FROM sys_menu WHERE id IN (72, 73, 74);
INSERT INTO sys_role_menu (role_id, menu_id)
SELECT 1, id FROM sys_menu WHERE perms_code IN (
  'ROLELIST_ADD', 'ROLELIST_EDIT', 'ROLELIST_DELETE',
  'DICTLIST_ADD', 'DICTLIST_EDIT', 'DICTLIST_DELETE'
);
