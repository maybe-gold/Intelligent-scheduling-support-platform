// 全局水印配置（单一事实源，均来自 .env，见 env.example）
// 演示标识：全站平铺水印，截图/录屏外传时可溯源为演示项目；正式交付可在 .env 关闭

const env = import.meta.env;

/** 读取数字型环境变量：未配置/非数字用默认值；合法数字（含 0）原样生效 */
function envNumber(key: string, fallback: number): number {
  const raw = (env[key] as string) ?? "";
  if (raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export const WATERMARK = {
  // 总开关：仅显式设为 "false" 时关闭（不配置默认开启）
  enabled: env.VITE_WATERMARK_ENABLED !== "false",
  // 水印文字，多行用 | 分隔。留空 = 跟随界面语言（i18n watermark.text）；
  // 在 .env 中显式配置则固定该文案，不随语言切换
  text: ((env.VITE_WATERMARK_TEXT as string) || "").trim(),
  // 字号（px）
  fontSize: envNumber("VITE_WATERMARK_FONT_SIZE", 14),
  // 透明度（0~1）
  opacity: Math.min(Math.max(envNumber("VITE_WATERMARK_OPACITY", 0.18), 0.01), 1),
  // 旋转角度（deg，负数为逆时针；0 = 水平）
  rotate: envNumber("VITE_WATERMARK_ROTATE", -22),
  // 文字颜色（选用中性灰，浅色管理页与深色大屏上均可辨识）
  color: (env.VITE_WATERMARK_COLOR as string) || "#8a94a6",
  // 相邻水印的水平/垂直间距（px）
  gapX: envNumber("VITE_WATERMARK_GAP_X", 180),
  gapY: envNumber("VITE_WATERMARK_GAP_Y", 140),
};
