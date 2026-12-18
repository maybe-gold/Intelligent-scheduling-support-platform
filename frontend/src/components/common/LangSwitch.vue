<template>
  <a-dropdown :trigger="['click']">
    <span class="lang-switch" :class="{ light }">
      <global-outlined class="ls-icon" />
      <span class="ls-text">{{ currentLabel }}</span>
    </span>
    <template #overlay>
      <a-menu :selected-keys="[locale]" @click="onPick">
        <a-menu-item key="zh-CN">简体中文</a-menu-item>
        <a-menu-item key="en">English</a-menu-item>
      </a-menu>
    </template>
  </a-dropdown>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { GlobalOutlined } from "@ant-design/icons-vue";
import { useI18n } from "vue-i18n";
import { setLocale, type AppLocale } from "@/i18n";

defineProps<{ /** 亮色文字（深色背景用，如登录页） */ light?: boolean }>();

const { locale } = useI18n();

const currentLabel = computed(() =>
  locale.value === "en" ? "English" : "中文"
);

function onPick({ key }: { key: string }) {
  setLocale(key as AppLocale);
}
</script>

<style scoped lang="scss">
.lang-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #515a6e;
  user-select: none;
  &:hover {
    color: #00599c;
  }
  &.light {
    color: rgba(255, 255, 255, 0.75);
    &:hover {
      color: #fff;
    }
  }
  .ls-icon {
    font-size: 15px;
  }
}
</style>
