import { useHttp } from "@/utils/http";

// ============ 登录 / 公共 ============

/** 获取 SM2 公钥（hex） */
export function getPublicKey() {
  return useHttp<string>({ url: "/sm2/getPublicKey", method: "get" });
}

/** 获取图形验证码 */
export function getVerifyCode() {
  return useHttp<{ captchaBase64Image: string; captchaUuid: string }>({
    url: "/login/getCaptcha",
    method: "get"
  });
}

/** 登录（password 为 SM2 密文；验证码字段演示版已关闭，保留可选以兼容恢复） */
export function login(data: {
  username: string;
  password: string;
  captchaCode?: string;
  captchaUuid?: string;
}) {
  return useHttp<{ token: string }>({ url: "/login", method: "post", data });
}

/** 模拟统一门户 SSO（原单一窗口） */
export function getSsoMockToken(code: string) {
  return useHttp<{ token: string; username: string }>({
    url: "/sso/mockLogin",
    method: "get",
    params: { code }
  });
}

/** 用户菜单树 */
export function getMenu() {
  return useHttp<{ menus: any[] }>({ url: "/menu/userMenu", method: "get" });
}

/** 按钮权限点 */
export function getUserPointList() {
  return useHttp<any[]>({ url: "/menu/userPointList", method: "get" });
}

/** 数据字典树 */
export function dicList() {
  return useHttp<any[]>({ url: "/dict/tree", method: "get" });
}

/** 修改密码（SM2 加密） */
export function savePasswordData(data: {
  userId: string | number;
  oldPassword: string;
  newPassword: string;
}) {
  return useHttp<any>({ url: "/user/updatePassword", method: "post", data });
}

/** 通知/待办任务数（顶栏铃铛） */
export function getNoticeCount() {
  return useHttp<number>({ url: "/notice/count", method: "get" });
}
