import { defineStore } from "pinia";
import { computed, ref } from "vue";

// 布局设置（侧边栏折叠）
export const useSettingsStore = defineStore(
  "settings",
  () => {
    const collapsed = ref(false);

    const getCollapsed = computed(() => collapsed.value);

    function toggleCollapsed() {
      collapsed.value = !collapsed.value;
    }

    return { collapsed, getCollapsed, toggleCollapsed };
  },
  {
    persist: true
  }
);
