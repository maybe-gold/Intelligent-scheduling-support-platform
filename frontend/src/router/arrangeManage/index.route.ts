import type { RouteRecordRaw } from "vue-router";

// 智能排班调度（url 与 sys_menu 种子一致；演示版保留排班计划 + 审核，构成提审-审核闭环）
const routes: RouteRecordRaw[] = [
  {
    path: "/arrangeManage/schedulingManage",
    meta: { title: "排班计划" },
    component: () => import("@/views/arrangeManage/schedulingManage/List.vue")
  },
  {
    path: "/arrangeManage/schedulingCheck",
    meta: { title: "排班审核" },
    component: () => import("@/views/arrangeManage/schedulingCheck/List.vue")
  }
];

export default routes;
