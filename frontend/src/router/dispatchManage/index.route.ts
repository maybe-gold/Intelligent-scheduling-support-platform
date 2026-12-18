import type { RouteRecordRaw } from "vue-router";

// 智能指挥调度管理（url 与 sys_menu 种子一致；演示版保留调度指挥会议）
// 注：设备看板已迁至根级全屏路由（router/index.ts MAP_ROUTE，与国门大屏同待遇）
const routes: RouteRecordRaw[] = [
  {
    path: "/dispatchManage/dispatchCommand",
    meta: { title: "调度指挥会议" },
    component: () => import("@/views/dispatchManage/dispatchCommand/List.vue")
  }
];

export default routes;
