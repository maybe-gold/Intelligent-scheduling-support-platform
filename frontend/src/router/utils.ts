/** 菜单树节点（与 store/menu 的 MenuItem 保持同构的最小接口） */
export interface MenuLike {
  url?: string;
  children?: MenuLike[];
}

/**
 * 打平权限菜单树：只保留叶子节点（有 url 的项）。
 * 分组节点（url 为空但有 children）在递归中被展开，不出现在结果里。
 */
export function flattenMenuArray<T extends { url?: string; children?: T[] }>(
  arr: T[]
): T[] {
  return arr.reduce<T[]>((result, item) => {
    if (Array.isArray(item.children) && item.children.length > 0) {
      result.push(...flattenMenuArray(item.children));
    } else {
      result.push(item);
    }
    return result;
  }, []);
}

/**
 * 权限菜单 × 路由表匹配：
 * - url 前缀匹配（/a 命中 /a 与 /a/b，不命中 /ab）
 * - 正则元字符转义，菜单 url 中的特殊字符按字面量处理
 * - url 为空的叶子（异常数据）直接忽略
 */
export function matchRoutes<T extends { path: string }>(
  routes: T[],
  menu: MenuLike[]
): T[] {
  return menu.flatMap((menuItem) => {
    const url = menuItem.url || "";
    if (!url) return [];
    const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`^${escaped}(/|$)`);
    return routes.filter((item) => regex.test(item.path));
  });
}
