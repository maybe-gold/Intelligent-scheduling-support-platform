import { ref } from "vue";

/**
 * 坐标拾取状态（地图组件共用）：
 * picking = 拾取模式开关；pick() 由各地图引擎的 click 事件回调调用
 */
export function useCoordPicker() {
  const picking = ref(false);
  const picked = ref<{ lng: number; lat: number } | null>(null);
  const copied = ref(false);
  let copiedTimer: ReturnType<typeof setTimeout> | null = null;

  function toggle() {
    picking.value = !picking.value;
    if (!picking.value) picked.value = null;
  }

  function pick(lng: number, lat: number) {
    picked.value = { lng: Number(lng.toFixed(6)), lat: Number(lat.toFixed(6)) };
    copied.value = false;
  }

  async function copy() {
    if (!picked.value) return;
    const text = `${picked.value.lng}, ${picked.value.lat}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 剪贴板 API 不可用时降级
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    copied.value = true;
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = false), 1500);
  }

  return { picking, picked, copied, toggle, pick, copy };
}
