<template>
  <a-modal v-model:visible="visible" :title="title" width="900px" :footer="null" destroy-on-close>
    <div class="em-chart-box">
      <Chart v-if="clonedOption" :option="clonedOption" />
    </div>
  </a-modal>
</template>

<script setup lang="ts">
// 图表放大弹窗：传入当前 option 的克隆
import { ref } from "vue";
import Chart from "@/components/chart/Chart.vue";

const visible = ref(false);
const title = ref("图表放大");
const clonedOption = ref<any>(null);

function open(option: any, name = "图表放大") {
  title.value = name;
  clonedOption.value = JSON.parse(JSON.stringify(option));
  visible.value = true;
}
defineExpose({ open });
</script>

<style scoped>
.em-chart-box {
  width: 100%;
  height: 480px;
}
</style>
