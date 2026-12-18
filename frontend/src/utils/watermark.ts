/**
 * 全局演示水印（单例）
 * - canvas 生成旋转文字纹理，以 background-repeat 平铺铺满视口
 * - pointer-events: none，不影响任何交互；z-index 置顶，覆盖登录页/管理端/大屏
 * - 防篡改：MutationObserver 监听节点被移除、style 被改写，自动恢复
 * 文案与样式见 src/config/watermark.ts（来自 .env，见 env.example）
 */
import { watch } from "vue";
import { WATERMARK } from "@/config/watermark";
import { i18n } from "@/i18n";

const CONTAINER_ID = "__demo-watermark__";

let container: HTMLDivElement | null = null;
let observer: MutationObserver | null = null;
// 期望的容器样式快照：observer 回调里据此区分"自身写入"与"外部篡改"，避免自触发死循环
let expectedCssText = "";

/** 水印文案：.env 显式配置则固定；留空则跟随界面语言 */
function resolveText() {
  return WATERMARK.text || i18n.global.t("watermark.text");
}

/** 生成单个平铺单元格的纹理（按 dpr 放大像素保证清晰度；同时返回 CSS 尺寸供 background-size 使用） */
function buildTile(): { url: string; w: number; h: number } {
  const lines = resolveText()
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { url: "", w: 0, h: 0 };

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const fontSize = WATERMARK.fontSize * dpr;
  const lineHeight = fontSize * 1.6;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { url: "", w: 0, h: 0 };

  const font = `${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.font = font;
  const textWidth = Math.max(...lines.map((l) => ctx.measureText(l).width));

  // 单元格 = 文字宽高 + 相邻水印留白（canvas 重设尺寸后字体状态会被清空，需重设）
  canvas.width = Math.ceil(textWidth + WATERMARK.gapX * dpr);
  canvas.height = Math.ceil(lineHeight * lines.length + WATERMARK.gapY * dpr);
  ctx.font = font;
  ctx.fillStyle = WATERMARK.color;
  ctx.globalAlpha = WATERMARK.opacity;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((WATERMARK.rotate * Math.PI) / 180);
  lines.forEach((line, i) => {
    ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lineHeight);
  });

  return {
    url: canvas.toDataURL("image/png"),
    // 纹理按 dpr 放大了像素，铺贴时按 CSS 尺寸（像素/dpr），字号/间距才不随屏幕缩放变大
    w: canvas.width / dpr,
    h: canvas.height / dpr
  };
}

/** 重置容器样式（cssText 覆盖式写入，篡改即被还原） */
function applyStyle() {
  if (!container) return;
  const tile = buildTile();
  const background = tile.url
    ? [
        `background-image: url("${tile.url}")`,
        `background-size: ${tile.w}px ${tile.h}px`,
        "background-repeat: repeat"
      ].join(";")
    : "background-image: none";
  container.style.cssText = [
    "position: fixed",
    "inset: 0",
    "z-index: 2147483000",
    "pointer-events: none",
    background
  ].join(";");
  // 快照存"读回归一化后"的值：浏览器会改写原始串（如 inset:0 -> inset:0px），
  // 若直接存写入值，自写入也会被判为篡改，造成 observer 死循环
  expectedCssText = container.style.cssText;
}

/** 节点缺失/被移除时重建，样式被改时重置 */
function restoreIfNeeded() {
  if (!container || !container.isConnected) {
    container = document.createElement("div");
    container.id = CONTAINER_ID;
    applyStyle();
    document.body.appendChild(container);
    observer?.observe(container, { attributes: true, attributeFilter: ["style"] });
  } else {
    applyStyle();
  }
}

/** 启用全局水印（幂等，可在 App 挂载时调用一次） */
export function setupWatermark() {
  if (!WATERMARK.enabled || observer) return;

  restoreIfNeeded();

  // 只监听 body 直接子节点增删 + 水印容器自身 style，避免全页面高频 DOM 变更带来的开销
  observer = new MutationObserver((muts) => {
    // style 被外部改写（与预期快照不一致）→ 重置；节点被移除 → 重建
    const tampered = muts.some(
      (m) => m.target === container && container.style.cssText !== expectedCssText
    );
    if (tampered && container?.isConnected) applyStyle();
    if (!container?.isConnected) restoreIfNeeded();
  });
  observer.observe(document.body, { childList: true });
  observer.observe(container!, { attributes: true, attributeFilter: ["style"] });
}

// 语言切换时重建水印纹理（仅在未配置固定文案时跟随）
watch(
  () => i18n.global.locale.value,
  () => {
    if (!WATERMARK.enabled || !container || WATERMARK.text) return;
    applyStyle();
  }
);
