<template>
  <div class="sso-loading">
    <a-spin size="large" tip="统一门户登录中..." />
  </div>
</template>

<script setup lang="ts">
import { message } from "ant-design-vue";
import { onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store/user";
import { useMenuStore } from "@/store/menu";
import { useDataDicStore } from "@/store/dict";
import { dicList, getMenu, getUserPointList, getSsoMockToken } from "@/api/sys";

const route = useRoute();
const router = useRouter();
const { saveToken, saveUserPointList } = useUserStore();
const { save: saveDicData } = useDataDicStore();
const { save: saveMenuData } = useMenuStore();

onMounted(async () => {
  const code = (route.query.code as string) || "demo";
  try {
    const res: any = await getSsoMockToken(code);
    saveToken(res.token);

    const menuRes: any = await getMenu();
    const menus = menuRes?.menus || [];
    if (!menus.length) {
      message.info("没有权限菜单");
      router.replace("/login");
      return;
    }
    const tree = menus.map((item: any) => ({
      title: item.name,
      url: item.url,
      icon: item.icon,
      children:
        item.childrenList?.map((child: any) => ({
          title: child.name,
          url: child.url,
          icon: child.icon,
          children:
            child.childrenList?.map((c: any) => ({
              title: c.name,
              url: c.url,
              icon: c.icon
            })) || []
        })) || []
    }));
    saveMenuData(tree);
    try {
      saveUserPointList((await getUserPointList()) || []);
    } catch (e) { /* ignore */ }
    try {
      saveDicData((await dicList()) || []);
    } catch (e) { /* ignore */ }
    router.replace("/dashboard");
  } catch (e) {
    message.error("统一门户登录失败");
    router.replace("/login");
  }
});
</script>

<style scoped>
.sso-loading {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #062038;
}
</style>
