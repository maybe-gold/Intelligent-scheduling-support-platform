<template>
  <div class="dashboard-page">
    <VoucherManage />
  </div>
</template>

<script setup lang="ts">
// 与原系统一致：首页直接内嵌 /voucher/manage 大屏（隐藏大屏自带页头）
import VoucherManage from "@/views/voucher/manage/List.vue";
</script>

<style scoped lang="scss">
.dashboard-page {
  width: 100%;
  height: calc(100vh - 110px);
  border-radius: 6px;
  overflow: hidden;
  background: #091f29;
}
</style>
