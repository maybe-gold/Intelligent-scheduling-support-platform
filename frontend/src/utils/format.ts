// 空值展示兜底工具：项目统一约定——单元格/插值里的缺失数据显示 "-"，容器级空态显示 i18n 的 common.noData
// 用法：模板插值 {{ dash(row.field) }}；customRender 里 customRender: ({ text }) => dash(text)

/**
 * null / undefined / 空白字符串 → 占位符（默认 "-"）
 * 注意：0 和 false 是合法数据，原样通过；对象/VNode 原样返回不包装
 */
export function dash<T>(value: T | null | undefined, fallback = "-"): T | string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string" && value.trim() === "") return fallback;
  return value;
}
