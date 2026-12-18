import { defineStore } from "pinia";
import { computed, ref } from "vue";

export interface UserInfo {
  id: string | number;
  username: string;
  trueName: string;
  orgCode?: string;
  orgName?: string;
  deptId?: string | number;
  phone?: string;
  pic?: string;
  roles?: string[];
}

// 用户 store（token + userInfo，持久化 sessionStorage）
export const useUserStore = defineStore(
  "user",
  () => {
    const token = ref("");
    const userInfo = ref<UserInfo | null>(null);
    const userPointList = ref<any[]>([]); // 按钮权限码

    const getToken = computed(() => token.value);

    function saveToken(value: string) {
      token.value = value;
    }
    function saveUserInfo(value: UserInfo) {
      userInfo.value = value;
    }
    function saveUserPointList(list: any[]) {
      userPointList.value = list;
    }
    function logout() {
      token.value = "";
      userInfo.value = null;
      userPointList.value = [];
    }

    return {
      token,
      userInfo,
      userPointList,
      getToken,
      saveToken,
      saveUserInfo,
      saveUserPointList,
      logout
    };
  },
  {
    persist: {
      storage: sessionStorage
    }
  }
);
