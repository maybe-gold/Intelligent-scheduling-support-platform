import type { RouteRecordRaw } from "vue-router";

// 系统管理（url 必须与 sys_menu 种子数据的 url 逐条一致）
const routes: RouteRecordRaw[] = [
  {
    path: "/systemManage/userList",
    meta: { title: "用户管理" },
    component: () => import("@/views/systemManage/user/List.vue")
  },
  {
    path: "/systemManage/roleList",
    meta: { title: "角色管理" },
    component: () => import("@/views/systemManage/role/List.vue")
  },
  {
    path: "/systemManage/operateLog",
    meta: { title: "操作日志" },
    component: () => import("@/views/systemManage/operateLog/List.vue")
  },
  {
    path: "/systemManage/dictList",
    meta: { title: "字典管理" },
    component: () => import("@/views/systemManage/dict/List.vue")
  }
];

export default routes;
