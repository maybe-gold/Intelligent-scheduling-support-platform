import { onBeforeUnmount, onMounted } from "vue";

/**
 * 大屏轮询：对齐整半分钟（30s 节拍）+ 页面隐藏时暂停
 */
export function usePolling(fn: () => void, intervalSec = 30) {
  let timer: any = null;
  let stopped = false;

  function schedule() {
    if (stopped) return;
    // 对齐到下一个 30s 整数倍时刻
    const now = Date.now();
    const cycle = intervalSec * 1000;
    const delay = cycle - (now % cycle) + 200;
    timer = setTimeout(() => {
      if (document.hidden) {
        schedule();
        return;
      }
      try {
        fn();
      } catch (e) {
        /* ignore */
      }
      schedule();
    }, delay);
  }

  function onVisibility() {
    if (!document.hidden) fn();
  }

  onMounted(() => {
    fn();
    schedule();
    document.addEventListener("visibilitychange", onVisibility);
  });

  onBeforeUnmount(() => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
  });

  return { stop: () => (stopped = true) };
}
