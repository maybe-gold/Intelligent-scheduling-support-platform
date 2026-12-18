import type { RouteRecordRaw } from "vue-router";

// 公共路由：404
const routes: RouteRecordRaw[] = [
  {
    path: "/:catchAll(.*)",
    name: "NotFound",
    meta: { title: "404" },
    component: () => import("@/views/NotFound.vue")
  }
];

export default routes;
