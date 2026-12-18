import type { RouteRecordRaw } from "vue-router";

// 低代码平台（url 与 sys_menu 种子一致）
const routes: RouteRecordRaw[] = [
  {
    path: "/lowcode/designer",
    meta: { title: "表单设计器" },
    component: () => import("@/views/lowcode/designer/List.vue")
  },
  {
    path: "/lowcode/render",
    meta: { title: "表单展示" },
    component: () => import("@/views/lowcode/render/List.vue")
  }
];

export default routes;
