import type { RouteRecordRaw } from "vue-router";

// 预警监测中心（url 与 sys_menu 种子一致；演示版仅保留监测预警配置——指标规则编辑器）
const routes: RouteRecordRaw[] = [
  {
    path: "/warningCenter/warningSetting",
    meta: { title: "监测预警配置" },
    component: () => import("@/views/warningCenter/warningSetting/List.vue")
  }
];

export default routes;
