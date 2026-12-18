import type { RouteRecordRaw } from "vue-router";

// 智能装备调度管理（url 与 sys_menu 种子一致；演示版仅保留视频监控）
const routes: RouteRecordRaw[] = [
  {
    path: "/IntelligentEquipmentManage/videoManage",
    meta: { title: "视频监控" },
    component: () => import("@/views/IntelligentEquipmentManage/videoManage/List.vue")
  }
];

export default routes;
