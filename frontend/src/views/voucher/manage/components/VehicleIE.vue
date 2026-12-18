<template>
  <PanelBox title="公路口岸当日通关车辆统计" :show-more="true" more-text="明细" @more="showDetail">
    <Chart :option="option" v-if="option" />
    <IndicatorModal
      ref="detailRef"
      title="当日通关车辆明细"
      detail-url="/details/vehicle"
      metric-name="当日通关车辆数"
      formula="统计当日各口岸已放行车辆总数，按出入境与大贸/互市拆分"
      :columns="detailColumns"
    />
  </PanelBox>
</template>

<script setup lang="ts">
// 公路口岸当日通关车辆统计（柱图：入境/出境 by 口岸）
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
    rows.value = (await http.get("/stat/carFlow")) as any;
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

const option = computed(() => {
  if (!rows.value.length) return null;
  const ports = rows.value.map((r) => r.port_code);
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    legend: { data: ["入境", "出境"], textStyle: { color: screenColors.text, fontSize: 11 }, top: 0, itemWidth: 12, itemHeight: 8 },
    grid: { left: 36, right: 8, top: 26, bottom: 22 },
    xAxis: {
      type: "category",
      data: ports,
      axisLine: { lineStyle: { color: screenColors.axis } },
      axisLabel: { color: screenColors.text, fontSize: 10 }
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(0,136,240,0.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 10 }
    },
    series: [
      {
        name: "入境",
        type: "bar",
        stack: "total",
        barWidth: 12,
        data: rows.value.map((r) => r.inbound || 0),
        itemStyle: { color: "#35c6ff", borderRadius: [3, 0, 0, 0] }
      },
      {
        name: "出境",
        type: "bar",
        stack: "total",
        barWidth: 12,
        data: rows.value.map((r) => r.outbound || 0),
        itemStyle: { color: "#0088f0", borderRadius: [0, 3, 0, 0] }
      }
    ]
  };
});

const detailColumns = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 100 },
  { title: "出入境", dataIndex: "出入境", key: "出入境", width: 80 },
  { title: "贸易类型", dataIndex: "贸易类型", key: "贸易类型", width: 90 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 80 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间", width: 150 },
  { title: "通关分钟", dataIndex: "通关分钟", key: "通关分钟", width: 90 }
];

function showDetail() {
  detailRef.value?.open();
}
</script>
