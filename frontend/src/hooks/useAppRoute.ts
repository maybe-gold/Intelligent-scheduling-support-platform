import type { RouteRecordRaw } from "vue-router";

export interface RouteModule {
  default: RouteRecordRaw[];
}

export type SetMatchedFn = (
  chain: Array<{ title: string; path: string }>
) => void;

let matchedChain: Array<{ title: string; path: string }> = [];

/**
 * 动态路由 hook：
 * - getRoutes：把 import.meta.glob 扫到的 .route.ts 模块打平为路由数组
 * - setMatched：记录当前路由对应的菜单链（面包屑用）
 */
export function useAppRoute() {
  async function getRoutes(
    globModules: Record<string, () => Promise<RouteModule>>
  ): Promise<RouteRecordRaw[]> {
    const routes: RouteRecordRaw[] = [];
    for (const key of Object.keys(globModules)) {
      const mod = await globModules[key]();
      if (mod.default) {
        routes.push(...mod.default);
      }
    }
    return routes;
  }

  function setMatched(to: any, _from: any, menuList: any[] = []) {
    const chain: Array<{ title: string; path: string }> = [];
    const walk = (items: any[], trail: any[]) => {
      for (const item of items) {
        const next = [...trail, item];
        if (item.url === to.path) {
          chain.length = 0;
          next.forEach((n) =>
            chain.push({ title: n.title || n.name, path: n.url })
          );
          return true;
        }
        if (item.children?.length && walk(item.children, next)) return true;
      }
      return false;
    };
    if (walk(menuList, [])) {
      matchedChain = chain;
    }
  }

  function getMatched() {
    return matchedChain;
  }

  return { getRoutes, setMatched, getMatched };
}
