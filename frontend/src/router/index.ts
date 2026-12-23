import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";
import NProgress from "nprogress";
import "nprogress/nprogress.css";
import { useUserStore } from "@/store/user";
import { useMenuStore } from "@/store/menu";
import { useAppRoute } from "@/hooks/useAppRoute";
import { flattenMenuArray, matchRoutes } from "./utils";
// 公共路由（404/403）
import CONST_ROUTE from "./common/index.route";
import AppMain from "@/components/AppMain.vue";

const STATIC_ROUTE: RouteRecordRaw[] = [
  {
    path: "/login",
    component: () => import("@/views/Login.vue")
  },
  {
    path: "/sso/callback",
    component: () => import("@/views/Link.vue")
  },
  // 开发期地图自检页已移除（演示版只保留业务页面）
];

// 根级全屏大屏路由（不套 AppMain，页面自身 100vw×100vh）
const MAP_ROUTE: RouteRecordRaw[] = [
  {
    path: "/panorama/tour",
    component: () => import("@/views/panorama/tour/List.vue")
  },
  {
    path: "/transit/monitor",
    component: () => import("@/views/transit/monitor/List.vue")
  },
  {
    path: "/voucher/manage",
    component: () => import("@/views/voucher/manage/List.vue")
  },
  {
    path: "/voucher/gateway",
    component: () => import("@/views/voucher/gateway/List.vue")
  },
  {
    // 设备看板：根级全屏路由（与国门大屏同待遇，不套 AppMain 外壳）
    path: "/dispatchManage/equipmentSignage",
    component: () => import("@/views/dispatchManage/equipmentSignage/List.vue")
  },
  {
    path: "/twin/editor",
    component: () => import("@/views/twin/editor.vue")
  },
  {
    path: "/voucher/earlyWarning",
    component: () => import("@/views/voucher/earlyWarning/List.vue")
  },
  {
    path: "/voucher/dispatch",
    component: () => import("@/views/voucher/earlyWarning/dispatch.vue")
  },
  {
    path: "/voucher/runSchedule",
    component: () => import("@/views/voucher/runSchedule/List.vue")
  },
  {
    path: "/voucher/analyse",
    component: () => import("@/views/voucher/runSchedule/analyse.vue")
  },
  {
    path: "/voucher/sendReport",
    component: () => import("@/views/voucher/sendReport/List.vue")
  },
  {
    path: "/voucher/sendInform",
    component: () => import("@/views/voucher/sendReport/sendInform.vue")
  },
  {
    path: "/dispatchCenter/trend/freight",
    component: () => import("@/views/dispatchCenter/trend/freight/List.vue")
  },
  {
    path: "/dispatchCenter/trend/products",
    component: () => import("@/views/dispatchCenter/trend/products/List.vue")
  },
  {
    // OPS-VISIT-TRACE 隐蔽审计入口（不在菜单，仅 URL 直达；后端按 ADMIN 角色校验数据权限；
    // 公开镜像构建时 public-sanitize.mjs 自动剔除此段，勿在公开库引用）
    path: "/ops/visitTrace",
    component: () => import("@/views/ops/visitTrace/List.vue")
  }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_APP_BASE_URL || ""),
  routes: [...STATIC_ROUTE, ...MAP_ROUTE, ...CONST_ROUTE]
});

let setMatchedFn: any = null;

// 路由守卫（复刻原逻辑：动态注册 + token 校验）
router.beforeEach(async (to, from) => {
  const { getToken } = useUserStore();
  const { list } = useMenuStore();

  if (router.getRoutes().length <= STATIC_ROUTE.length + MAP_ROUTE.length + CONST_ROUTE.length + 1 && getToken) {
    const { getRoutes, setMatched } = useAppRoute();
    const routes = await getRoutes(
      import.meta.glob("./**/*.route.{ts,js}") as any
    );
    const menuList = flattenMenuArray(list);
    const permissionRoute = matchRoutes(routes, menuList);
    router.addRoute({
      path: "/",
      component: AppMain,
      children: [...permissionRoute, ...CONST_ROUTE]
    });
    setMatchedFn = setMatched;
    // 必须回传 query/param，否则强制刷新时丢失参数
    return { replace: true, path: to.path, query: to.query, params: to.params };
  }
  const isNotLoginPage = to.path.indexOf("login") === -1;
  const isNotLinkPage = to.path.indexOf("link") === -1;
  const isNotCallbackPage = to.path.indexOf("callback") === -1;
  if (!getToken) {
    if (isNotLoginPage && isNotLinkPage && isNotCallbackPage) {
      return {
        path: "/login",
        replace: true,
        query: { redirect: from.fullPath }
      };
    }
  } else {
    if (!isNotLoginPage) {
      return from.path;
    }
  }
  setMatchedFn && setMatchedFn(to, from, list);
  NProgress.start();
});

router.afterEach(() => {
  NProgress.done();
  window.scrollTo(0, 0);
});

NProgress.configure({
  easing: "ease",
  speed: 800,
  showSpinner: false,
  trickleSpeed: 200,
  minimum: 0.3
});

export default router;
