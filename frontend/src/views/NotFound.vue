<template>
  <div class="not-found">
    <div class="nf-code">404</div>
    <div class="nf-text">{{ t("notFound.text") }}</div>
    <a-button type="primary" @click="goHome">{{ t("notFound.backHome") }}</a-button>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const router = useRouter();
const goHome = () => router.replace("/voucher/manage");
</script>

<style scoped lang="scss">
.not-found {
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background: #f0f2f5;
  .nf-code {
    font-size: 96px;
    font-weight: 700;
    color: #00599c;
    line-height: 1;
  }
  .nf-text {
    color: #515a6e;
    margin-bottom: 12px;
  }
}
</style>
