import type { App, Directive } from "vue";
import { useUserStore } from "@/store/user";

function hasPerm(code: string): boolean {
  const { userPointList } = useUserStore();
  // admin 角色拥有全部权限点；未配置权限点的环境默认放行
  if (!userPointList.length) return true;
  return userPointList.some((p: any) => p.perms_code === code);
}

/** v-permission="'USERLIST_ADD'" —— 无权限时移除元素 */
const permission: Directive = {
  mounted(el: HTMLElement, binding) {
    if (!hasPerm(binding.value)) {
      el.style.display = "none";
    }
  }
};

/** v-permission-tip="'USERLIST_ADD'" —— 无权限时置灰并提示 */
const permissionTip: Directive = {
  mounted(el: HTMLElement, binding) {
    if (!hasPerm(binding.value)) {
      el.style.opacity = "0.5";
      el.style.cursor = "not-allowed";
      el.title = "无操作权限";
    }
  }
};

export function registerDirectives(app: App) {
  app.directive("permission", permission);
  app.directive("permission-tip", permissionTip);
}
