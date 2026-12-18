import type { RouteRecordRaw } from "vue-router";

// OpenLayers 智慧地图演示（url 与 sys_menu 种子一致）
const routes: RouteRecordRaw[] = [
  {
    path: "/openlayers/demo",
    meta: { title: "智慧地图" },
    component: () => import("@/views/openlayers/demo/List.vue")
  }
];

export default routes;
