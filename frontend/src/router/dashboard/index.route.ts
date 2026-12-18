import type { RouteRecordRaw } from "vue-router";

// 首页：内嵌交易凭证管理大屏（与原系统 /dashboard 行为一致）
const routes: RouteRecordRaw[] = [
  {
    path: "/dashboard",
    name: "Dashboard",
    meta: { title: "首页", KeepOpen: true },
    component: () => import("@/views/dashboard/List.vue")
  }
];

export default routes;
