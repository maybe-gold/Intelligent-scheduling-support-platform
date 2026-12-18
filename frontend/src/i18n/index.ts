/**
 * vue-i18n 入口（Composition 模式）
 * - 语言持久化：独立 localStorage key（app_locale），默认中文
 * - 切换语言：setLocale() 同步 i18n + dayjs + localStorage
 * - antd 组件库文案由 App.vue 的 a-config-provider 按 i18n locale 联动
 */
import { createI18n } from "vue-i18n";
import dayjs from "dayjs";
import zhCN from "./locales/zh-CN";
import en from "./locales/en";
import { MENU_TITLES_EN } from "./menus";

export type AppLocale = "zh-CN" | "en";

const STORAGE_KEY = "app_locale";

export function getInitialLocale(): AppLocale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh-CN") return saved;
  } catch {
    /* 隐私模式等场景读不到，走默认 */
  }
  return "zh-CN";
}

const dayjsLocaleMap: Record<AppLocale, string> = {
  "zh-CN": "zh-cn",
  en: "en"
};

/** 切换全局语言（i18n + dayjs + 持久化） */
export function setLocale(locale: AppLocale) {
  i18n.global.locale.value = locale;
  dayjs.locale(dayjsLocaleMap[locale]);
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
}

/** 菜单标题翻译：按后端中文名命中英文映射，未命中回退原名 */
export function menuTitle(name: string): string {
  if (i18n.global.locale.value !== "en") return name;
  return MENU_TITLES_EN[name] || name;
}

export const i18n = createI18n({
  legacy: false,
  locale: getInitialLocale(),
  fallbackLocale: "zh-CN",
  messages: {
    "zh-CN": zhCN,
    en
  }
});

// 初始化 dayjs 语言（与 i18n 初始值一致）
dayjs.locale(dayjsLocaleMap[getInitialLocale()]);
