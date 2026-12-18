<template>
  <ScreenLayout title="预警分析大屏" :show-select="false">
    <!-- 模式切换 -->
    <div class="ew-toolbar">
      <a-radio-group v-model:value="mode" size="small" button-style="solid">
        <a-radio-button value="wisdom">智慧口岸</a-radio-button>
        <a-radio-button value="tradition">传统口岸</a-radio-button>
      </a-radio-group>
      <a-radio-group v-model:value="direction" size="small" button-style="solid">
        <a-radio-button value="E">出境</a-radio-button>
        <a-radio-button value="I">入境</a-radio-button>
      </a-radio-group>
      <span class="ew-total">
        全链路平均 <b>{{ data.total }}</b> 分钟 · 样本 {{ data.count }} 辆（近7天）
      </span>
    </div>

    <!-- 环节流程图 -->
    <div class="ew-flow">
      <PanelBox title="通关环节耗时流程">
        <FlowChart v-if="data.steps?.length" :steps="data.steps" />
        <a-empty v-else :image="simpleImg" :description="t('common.noData')" />
      </PanelBox>
    </div>

    <!-- 底部四图 -->
    <div class="ew-charts">
      <div class="ew-chart-panel">
        <PanelBox title="当日实时车流量" :show-more="true" more-text="明细" @more="openDetail('vehicle', '当日实时车流量', '统计当日各小时放行车辆数，按出入境拆分', vehicleCols)">
          <Chart :option="trafficOption" v-if="trafficOption" />
        </PanelBox>
      </div>
      <div class="ew-chart-panel">
        <PanelBox title="通行时长占比" :show-more="true" more-text="明细" @more="openDetail('averagePassTime', '通行时长占比', '近7天通关时长按区间占比（1小时内/1-3小时/3-8小时/8小时以上）', ratioCols)">
          <Chart :option="ratioOption" v-if="ratioOption" />
        </PanelBox>
      </div>
      <div class="ew-chart-panel">
        <PanelBox title="日高峰车流量（30天）">
          <Chart :option="peakOption" v-if="peakOption" />
        </PanelBox>
      </div>
      <div class="ew-chart-panel">
        <PanelBox title="流量峰值时间分布（30天）">
          <Chart :option="distOption" v-if="distOption" />
        </PanelBox>
      </div>
    </div>

    <IndicatorModal ref="detailRef" :title="detailCfg.title" :detail-url="detailCfg.url" :metric-name="detailCfg.name" :formula="detailCfg.formula" :columns="detailCfg.columns" />
  </ScreenLayout>
</template>

<script setup lang="ts">
import { Empty } from "ant-design-vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePolling } from "@/hooks/usePolling";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import FlowChart from "@/components/screen/FlowChart.vue";
import Chart from "@/components/chart/Chart.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";

const simpleImg = Empty.PRESENTED_IMAGE_SIMPLE;
const { t } = useI18n();
const mode = ref("wisdom");
const direction = ref("E");
const data = ref<any>({ steps: [], total: 0, count: 0 });
const traffic = ref<any[]>([]);
const ratio = ref<any>({});
const peak = ref<any[]>([]);
const dist = ref<any>({});
const detailRef = ref<any>(null);
const detailCfg = ref<any>({ title: "", url: "", name: "", formula: "", columns: [] });

async function loadFlow() {
  try {
    data.value = await http.get("/ieProcessRecord/processStat", {
      params: { mode: mode.value, direction: direction.value }
    }) as any;
  } catch (e) { /* ignore */ }
}
watch([mode, direction], loadFlow);

async function loadCharts() {
  try {
    const [t, r, p, d]: any[] = await Promise.all([
      http.get("/trendAnalysis/realTimeTraffic"),
      http.get("/trendAnalysis/passingTimeRatio"),
      http.get("/trendAnalysis/dailyTrafficPeak"),
      http.get("/trendAnalysis/trafficPeakDistribution")
    ]);
    traffic.value = t || [];
    ratio.value = r || {};
    peak.value = p || [];
    dist.value = d || {};
  } catch (e) { /* ignore */ }
}

usePolling(loadCharts, 30);
loadFlow();

const trafficOption = computed(() => {
  if (!traffic.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    legend: { data: ["入境", "出境"], textStyle: { color: screenColors.text, fontSize: 11 }, top: 0 },
    grid: { left: 36, right: 10, top: 26, bottom: 22 },
    xAxis: { type: "category", data: traffic.value.map((r) => r.hour), axisLabel: { color: screenColors.text, fontSize: 10 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [
      { name: "入境", type: "line", smooth: true, data: traffic.value.map((r) => r.inbound || 0), itemStyle: { color: "#35c6ff" } },
      { name: "出境", type: "line", smooth: true, data: traffic.value.map((r) => r.outbound || 0), itemStyle: { color: "#ffd04b" } }
    ]
  };
});

const ratioOption = computed(() => {
  if (!Object.keys(ratio.value).length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "item" },
    legend: { textStyle: { color: screenColors.text, fontSize: 11 }, bottom: 0 },
    series: [{
      type: "pie",
      radius: ["42%", "66%"],
      center: ["50%", "44%"],
      label: { show: false },
      data: [
        { name: "1小时内", value: ratio.value.lt1h || 0, itemStyle: { color: "#52c41a" } },
        { name: "1-3小时", value: ratio.value.h1_3 || 0, itemStyle: { color: "#35c6ff" } },
        { name: "3-8小时", value: ratio.value.h3_8 || 0, itemStyle: { color: "#faad14" } },
        { name: "8小时以上", value: ratio.value.gt8h || 0, itemStyle: { color: "#e5484d" } }
      ]
    }]
  };
});

const peakOption = computed(() => {
  if (!peak.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 10, top: 16, bottom: 22 },
    xAxis: { type: "category", data: peak.value.map((r) => String(r.d).slice(5)), axisLabel: { color: screenColors.text, fontSize: 9 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [{
      type: "bar",
      data: peak.value.map((r) => r.peak),
      barWidth: 10,
      itemStyle: { borderRadius: [3, 3, 0, 0], color: "#35c6ff" }
    }]
  };
});

const distOption = computed(() => {
  if (!Object.keys(dist.value).length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 10, top: 16, bottom: 22 },
    xAxis: { type: "category", data: ["0-7时", "8-11时", "12-15时", "16-19时", "20-23时"], axisLabel: { color: screenColors.text, fontSize: 10 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [{
      type: "bar",
      data: [dist.value.h07, dist.value.h811, dist.value.h1215, dist.value.h1619, dist.value.h2023],
      barWidth: 22,
      itemStyle: { borderRadius: [4, 4, 0, 0], color: "#0088f0" }
    }]
  };
});

const vehicleCols = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
  { title: "出入境", dataIndex: "出入境", key: "出入境", width: 80 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 80 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间" }
];
const ratioCols = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
  { title: "查验类型", dataIndex: "查验类型", key: "查验类型", width: 110 },
  { title: "通关分钟", dataIndex: "通关分钟", key: "通关分钟", width: 100 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间" }
];

function openDetail(url: string, title: string, formula: string, columns: any[]) {
  detailCfg.value = { title, url, name: title, formula, columns };
  detailRef.value?.open();
}
</script>

<style scoped lang="scss">
.ew-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
  .ew-total {
    margin-left: auto;
    color: rgba(207, 233, 255, 0.7);
    font-size: 13px;
    b { color: #ffd04b; font-size: 16px; font-family: Consolas, monospace; }
  }
  :deep(.ant-radio-button-wrapper) {
    background: transparent;
    border-color: rgba(0, 136, 240, 0.4);
    color: #cfe9ff;
    &:before { background: transparent; }
    &.ant-radio-button-wrapper-checked {
      background: rgba(0, 136, 240, 0.35);
      border-color: #0088f0;
    }
  }
}
.ew-flow {
  flex: 0.75;
  min-height: 0;
  margin-bottom: 10px;
}
.ew-charts {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  .ew-chart-panel {
    min-width: 0;
    min-height: 0;
  }
}
</style>
