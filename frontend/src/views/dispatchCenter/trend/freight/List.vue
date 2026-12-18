<template>
  <ScreenLayout title="货运高峰趋势分析" :show-select="false">
    <div class="fr-toolbar">
      <a-radio-group v-model:value="direction" size="small" button-style="solid">
        <a-radio-button value="I">进口</a-radio-button>
        <a-radio-button value="E">出口</a-radio-button>
      </a-radio-group>
      <a-month-picker v-model:value="month" value-format="YYYY-MM" size="small" style="width: 120px" />
      <span class="fr-tip">点击图表可放大查看</span>
    </div>

    <div class="fr-grid">
      <div class="fr-panel">
        <PanelBox title="进出口货运量" :show-more="true" more-text="放大" @more="enlarge('cargo')">
          <Chart :option="cargoOption" v-if="cargoOption" />
        </PanelBox>
      </div>
      <div class="fr-panel">
        <PanelBox title="进/出口货运量情况" :show-more="true" more-text="放大" @more="enlarge('situation')">
          <Chart :option="situationOption" v-if="situationOption" />
        </PanelBox>
      </div>
      <div class="fr-panel">
        <PanelBox title="查验率与查验命中率" :show-more="true" more-text="放大" @more="enlarge('check')">
          <Chart :option="checkOption" v-if="checkOption" />
        </PanelBox>
      </div>
      <div class="fr-panel">
        <PanelBox title="平均通行时长" :show-more="true" more-text="放大" @more="enlarge('passage')">
          <Chart :option="passageOption" v-if="passageOption" />
        </PanelBox>
      </div>
      <div class="fr-panel">
        <PanelBox title="重载车辆" :show-more="true" more-text="明细" @more="showDetail">
          <Chart :option="loadedOption" v-if="loadedOption" />
        </PanelBox>
      </div>
      <div class="fr-panel">
        <PanelBox title="车辆与重载车辆" :show-more="true" more-text="放大" @more="enlarge('carTruck')">
          <Chart :option="carTruckOption" v-if="carTruckOption" />
        </PanelBox>
      </div>
    </div>

    <EchartsModal ref="enlargeRef" />
    <IndicatorModal ref="detailRef" title="重载车辆明细" detail-url="/details/carAndTruck" metric-name="重载车辆" formula="近14天各口岸货运统计中的重载车辆占比" :columns="detailCols" />
  </ScreenLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { usePolling } from "@/hooks/usePolling";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import Chart from "@/components/chart/Chart.vue";
import EchartsModal from "@/components/common/EchartsModal.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";

const direction = ref("I");
const month = ref(new Date().toISOString().slice(0, 7));
const freight = ref<any[]>([]);
const situation = ref<any[]>([]);
const carTruck = ref<any[]>([]);
const check = ref<any[]>([]);
const enlargeRef = ref<any>(null);
const detailRef = ref<any>(null);

async function load() {
  try {
    const [f, s, c, ck]: any[] = await Promise.all([
      http.get("/trendAnalysis/freight", { params: { month: month.value, direction: direction.value } }),
      http.get("/trendAnalysis/freightSituation"),
      http.get("/trendAnalysis/carAndTruck"),
      http.get("/trendAnalysis/checkRateAndHitRate")
    ]);
    freight.value = (f || []).filter((r: any) => r.direction === direction.value);
    situation.value = s || [];
    carTruck.value = c || [];
    check.value = ck || [];
  } catch (e) { /* ignore */ }
}
watch([direction, month], load);
usePolling(load, 60);

const dayAxis = computed(() => freight.value.map((r) => String(r.date).slice(5)));

const cargoOption = computed(() => {
  if (!freight.value.length) return null;
  return baseLine([
    { name: "货运量(吨)", data: freight.value.map((r) => Math.round(r.cargo)) }
  ], dayAxis.value);
});

const passageOption = computed(() => {
  if (!freight.value.length) return null;
  return baseLine([
    { name: "平均通行时长(分)", data: freight.value.map((r) => Math.round(r.passage)) }
  ], dayAxis.value);
});

const situationOption = computed(() => {
  if (!situation.value.length) return null;
  const ports = [...new Set(situation.value.map((r) => r.port_code))];
  const data = ports.map((p) => {
    const row = situation.value.find((r) => r.port_code === p && r.direction === direction.value);
    return { name: p, value: row?.cargo_tons || 0 };
  }).filter((x) => x.value > 0);
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "item", formatter: "{b}: {c} 吨 ({d}%)" },
    legend: { textStyle: { color: screenColors.text, fontSize: 11 }, bottom: 0 },
    series: [{ type: "pie", radius: ["40%", "64%"], center: ["50%", "44%"], label: { show: false }, data }]
  };
});

const checkOption = computed(() => {
  if (!check.value.length) return null;
  return baseLine([
    { name: "查验率%", data: check.value.map((r) => r.check_rate) },
    { name: "命中率%", data: check.value.map((r) => r.hit_rate) }
  ], check.value.map((r) => String(r.date).slice(5)), "%");
});

const loadedOption = computed(() => {
  if (!carTruck.value.length) return null;
  const byPort: Record<string, number> = {};
  carTruck.value.filter((r) => r.direction === direction.value).forEach((r) => {
    byPort[r.port_code] = (byPort[r.port_code] || 0) + Number(r.loaded_vehicles);
  });
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 42, right: 12, top: 14, bottom: 22 },
    xAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    yAxis: { type: "category", data: Object.keys(byPort), axisLabel: { color: screenColors.text, fontSize: 11 } },
    series: [{
      type: "bar", data: Object.values(byPort), barWidth: 12,
      itemStyle: { borderRadius: 6, color: "#ffd04b" },
      label: { show: true, position: "right", color: screenColors.text, fontSize: 10 }
    }]
  };
});

const carTruckOption = computed(() => {
  if (!carTruck.value.length) return null;
  // 按日期聚合（同日多口岸求和），再取最近 14 天
  const byDate: Record<string, { v: number; l: number }> = {};
  carTruck.value
    .filter((r) => r.direction === direction.value)
    .forEach((r) => {
      const d = String(r.date);
      byDate[d] = byDate[d] || { v: 0, l: 0 };
      byDate[d].v += Number(r.vehicles) || 0;
      byDate[d].l += Number(r.loaded_vehicles) || 0;
    });
  const dates = Object.keys(byDate).sort().slice(-14);
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    legend: { data: ["车辆", "重载车辆"], textStyle: { color: screenColors.text, fontSize: 11 }, top: 0 },
    grid: { left: 42, right: 12, top: 26, bottom: 22 },
    xAxis: { type: "category", data: dates.map((d) => d.slice(5)), axisLabel: { color: screenColors.text, fontSize: 9 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [
      { name: "车辆", type: "line", smooth: true, data: dates.map((d) => byDate[d].v), itemStyle: { color: "#35c6ff" } },
      { name: "重载车辆", type: "line", smooth: true, data: dates.map((d) => byDate[d].l), itemStyle: { color: "#ffd04b" } }
    ]
  };
});

function baseLine(series: any[], axis: string[], unit = "") {
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    legend: series.length > 1 ? { data: series.map((s) => s.name), textStyle: { color: screenColors.text, fontSize: 11 }, top: 0 } : undefined,
    grid: { left: 46, right: 12, top: series.length > 1 ? 26 : 16, bottom: 22 },
    xAxis: { type: "category", data: axis, axisLabel: { color: screenColors.text, fontSize: 9 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", name: unit, nameTextStyle: { color: "rgba(207,233,255,.5)" }, splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: series.map((s) => ({ ...s, type: "line", smooth: true, showSymbol: false }))
  };
}

const optionMap = computed(() => ({
  cargo: cargoOption.value,
  situation: situationOption.value,
  check: checkOption.value,
  passage: passageOption.value,
  carTruck: carTruckOption.value
}));

function enlarge(key: string) {
  const titles: Record<string, string> = {
    cargo: "进出口货运量", situation: "进/出口货运量情况", check: "查验率与查验命中率",
    passage: "平均通行时长", carTruck: "车辆与重载车辆"
  };
  enlargeRef.value?.open(optionMap.value[key], titles[key]);
}

const detailCols = [
  { title: "日期", dataIndex: "日期", key: "日期", width: 100 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 80 },
  { title: "方向", dataIndex: "方向", key: "方向", width: 80 },
  { title: "车辆数", dataIndex: "车辆数", key: "车辆数", width: 90 },
  { title: "重载车辆", dataIndex: "重载车辆", key: "重载车辆", width: 90 },
  { title: "重载占比%", dataIndex: "重载占比", key: "重载占比", width: 90 }
];
function showDetail() {
  detailRef.value?.open();
}
</script>

<style scoped lang="scss">
.fr-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 10px;
  .fr-tip { margin-left: auto; color: rgba(207,233,255,0.4); font-size: 12px; }
  :deep(.ant-radio-button-wrapper) {
    background: transparent; border-color: rgba(0,136,240,0.4); color: #cfe9ff;
    &:before { background: transparent; }
    &.ant-radio-button-wrapper-checked { background: rgba(0,136,240,0.35); border-color: #0088f0; }
  }
}
.fr-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: 1fr 1fr;
  gap: 10px;
  .fr-panel { min-width: 0; min-height: 0; }
}
</style>
