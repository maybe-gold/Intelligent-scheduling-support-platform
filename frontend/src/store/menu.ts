import { defineStore } from "pinia";
import { ref } from "vue";

export interface MenuItem {
  title: string;
  url: string;
  icon?: string;
  children?: MenuItem[];
}

// 菜单 store（后端菜单树映射为 {title,url,icon,children}）
export const useMenuStore = defineStore(
  "menu",
  () => {
    const list = ref<MenuItem[]>([]);

    function save(menus: MenuItem[]) {
      list.value = menus;
    }

    function clear() {
      list.value = [];
    }

    return { list, save, clear };
  },
  {
    persist: {
      storage: sessionStorage
    }
  }
);
