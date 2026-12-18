<template>
  <a-config-provider :locale="antdLocale">
    <router-view />
    <!-- 全局 AI 助手悬浮球（可拖拽 · 边缘吸附） -->
    <AiAssistant />
  </a-config-provider>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import zhCN from "ant-design-vue/es/locale/zh_CN";
import enUS from "ant-design-vue/es/locale/en_US";
import { useI18n } from "vue-i18n";
import { setupWatermark } from "@/utils/watermark";
import AiAssistant from "@/components/common/AiAssistant.vue";

const { locale } = useI18n();

// antd 组件库内置文案跟随 i18n 语言
const antdLocale = computed(() => (locale.value === "en" ? enUS : zhCN));

onMounted(setupWatermark);
</script>

<style lang="scss"></style>
