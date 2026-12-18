import { defineStore } from "pinia";
import { ref } from "vue";

export interface TabItem {
  path: string;
  title: string;
  name?: string;
}

// 多标签页状态：AppMain 消费；meta.KeepOpen 的页面固定不可关闭
export const useTabsStore = defineStore("tabs", () => {
  const tabs = ref<TabItem[]>([]);
  const active = ref("");

  function addTab(tab: TabItem, keepOpen = false) {
    if (!tabs.value.find((t) => t.path === tab.path)) {
      if (keepOpen) {
        tabs.value.unshift({ ...tab });
      } else {
        tabs.value.push({ ...tab });
      }
    }
    active.value = tab.path;
  }

  function removeTab(path: string, keepOpenPaths: string[] = []) {
    const idx = tabs.value.findIndex((t) => t.path === path);
    if (idx === -1) return null;
    if (keepOpenPaths.includes(path)) return null; // 固定页不可关闭
    tabs.value.splice(idx, 1);
    if (active.value === path) {
      const next = tabs.value[idx] || tabs.value[idx - 1];
      active.value = next?.path || "/";
      return active.value;
    }
    return null;
  }

  function removeOthers(path: string, keepOpenPaths: string[] = []) {
    tabs.value = tabs.value.filter(
      (t) => t.path === path || keepOpenPaths.includes(t.path)
    );
    active.value = path;
  }

  function removeAll(keepOpenPaths: string[] = []) {
    tabs.value = tabs.value.filter((t) => keepOpenPaths.includes(t.path));
    const next = tabs.value[0];
    active.value = next?.path || "/";
    return active.value;
  }

  function clear() {
    tabs.value = [];
    active.value = "";
  }

  return { tabs, active, addTab, removeTab, removeOthers, removeAll, clear };
});
