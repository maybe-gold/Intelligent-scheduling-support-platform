<template>
  <div ref="chartRef" class="v-chart" :style="{ width: '100%', height: '100%' }"></div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps<{
  option: echarts.EChartsOption | Record<string, unknown> | null;
  loading?: boolean;
}>();

const chartRef = ref<HTMLDivElement>();
let chart: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

function render(option: echarts.EChartsOption | Record<string, unknown> | null) {
  if (!chart || !option) return;
  chart.setOption(option, true);
}

onMounted(() => {
  if (!chartRef.value) return;
  chart = echarts.init(chartRef.value);
  render(props.option);
  // 补充原版缺失的容器尺寸监听
  resizeObserver = new ResizeObserver(() => chart?.resize());
  resizeObserver.observe(chartRef.value);
});

watch(
  () => props.option,
  (val) => render(val),
  { deep: true }
);

watch(
  () => props.loading,
  (val) => {
    val ? chart?.showLoading({ color: "#0088f0", maskColor: "rgba(0,0,0,0)" }) : chart?.hideLoading();
  }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chart?.dispose();
  chart = null;
});

defineExpose({
  chart: () => chart,
  setOption: (option: any, notMerge?: boolean) => chart?.setOption(option, notMerge),
  resize: () => chart?.resize()
});
</script>

<style scoped>
.v-chart {
  min-width: 0;
  min-height: 0;
}
</style>
