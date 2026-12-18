<template>
  <PanelBox title="平均通行时间（近7天）" :show-more="true" more-text="明细" @more="showDetail">
    <Chart :option="option" v-if="option" />
    <IndicatorModal
      ref="detailRef"
      title="平均通行时间明细"
      detail-url="/details/averagePassTime"
      metric-name="平均通行时长"
      formula="申报时间至放行时间的平均间隔（命中查验/非命中查验分别统计，近7天）"
      :columns="detailColumns"
    />
  </PanelBox>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { usePolling } from "@/hooks/usePolling";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import PanelBox from "./PanelBox.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";

const rows = ref<any[]>([]);
const detailRef = ref<any>(null);

async function load() {
  try {
    rows.value = (await http.get("/stat/statPassTimeAvg")) as any;
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

const option = computed(() => {
  if (!rows.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 40, right: 14, top: 26, bottom: 24 },
    xAxis: {
      type: "category",
      data: rows.value.map((r) => r.check_type),
      axisLine: { lineStyle: { color: screenColors.axis } },
      axisLabel: { color: screenColors.text, fontSize: 11 }
    },
    yAxis: {
      type: "value",
      name: "分钟",
      nameTextStyle: { color: "rgba(207,233,255,0.5)" },
      splitLine: { lineStyle: { color: "rgba(0,136,240,0.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 10 }
    },
    series: [
      {
        type: "bar",
        barWidth: 34,
        data: rows.value.map((r, i) => ({
          value: r.avg_minutes,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: {
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: i === 0 ? "#35c6ff" : "#ffd04b" },
                { offset: 1, color: i === 0 ? "rgba(53,198,255,0.15)" : "rgba(255,208,75,0.15)" }
              ]
            }
          }
        })),
        label: {
          show: true,
          position: "top",
          color: screenColors.text,
          formatter: (p: any) => `${p.value}分`
        }
      }
    ]
  };
});

const detailColumns = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 90 },
  { title: "查验类型", dataIndex: "查验类型", key: "查验类型", width: 110 },
  { title: "通关分钟", dataIndex: "通关分钟", key: "通关分钟", width: 100 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间" }
];

function showDetail() {
  detailRef.value?.open();
}
</script>
