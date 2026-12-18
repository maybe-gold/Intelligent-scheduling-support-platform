<template>
  <ScreenLayout title="全区通关运行情况" :show-select="false">
    <div class="an-toolbar">
      <a-radio-group v-model:value="range" size="small" button-style="solid">
        <a-radio-button value="day">本日</a-radio-button>
        <a-radio-button value="month">本月</a-radio-button>
        <a-radio-button value="year">本年</a-radio-button>
      </a-radio-group>
      <span class="an-summary">
        放行 <b>{{ summary.total }}</b> 辆 · 平均通关 <b>{{ summary.avg }}</b> 分钟 · 最短
        <b class="good">{{ summary.min }}</b> 分 · 最长 <b class="warn">{{ summary.max }}</b> 分
      </span>
    </div>

    <!-- 分时段车流热力 + 口岸对比 -->
    <div class="an-grid">
      <div class="an-panel">
        <PanelBox title="分时段车流量（热力）">
          <Chart :option="hourOption" v-if="hourOption" />
        </PanelBox>
      </div>
      <div class="an-panel">
        <PanelBox title="各口岸平均通关时长">
          <Chart :option="avgOption" v-if="avgOption" />
        </PanelBox>
      </div>
      <div class="an-panel">
        <PanelBox title="出入境构成">
          <Chart :option="pieOption" v-if="pieOption" />
        </PanelBox>
      </div>
      <div class="an-panel">
        <PanelBox title="通关时长区间分布">
          <Chart :option="rangeOption" v-if="rangeOption" />
        </PanelBox>
      </div>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { usePolling } from "@/hooks/usePolling";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import Chart from "@/components/chart/Chart.vue";

const range = ref("day");
const hourTraffic = ref<any[]>([]);
const avgByPort = ref<any[]>([]);
const pieData = ref({ inbound: 0, outbound: 0 });
const rangeDist = ref<any>({});
const summary = ref({ total: 0, avg: 0, min: 0, max: 0 });

async function load() {
  try {
    const [t, a, i, r, s]: any[] = await Promise.all([
      http.get("/trendAnalysis/realTimeTraffic"),
      http.get("/trendAnalysis/averagePassingTime"),
      http.get("/stat/carFlow"),
      http.get("/trendAnalysis/passingTimeRatio"),
      http.get("/stat/passSummary", { params: { range: range.value } }).catch(() => null)
    ]);
    hourTraffic.value = t || [];
    avgByPort.value = a || [];
    pieData.value = {
      inbound: (i || []).reduce((s: number, x: any) => s + Number(x.inbound || 0), 0),
      outbound: (i || []).reduce((s: number, x: any) => s + Number(x.outbound || 0), 0)
    };
    rangeDist.value = r || {};
    summary.value = s || summary.value;
  } catch (e) { /* ignore */ }
}
usePolling(load, 30);

const hourOption = computed(() => {
  if (!hourTraffic.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 10, top: 16, bottom: 22 },
    xAxis: { type: "category", data: hourTraffic.value.map((r) => r.hour), axisLabel: { color: screenColors.text, fontSize: 10 }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [{
      type: "bar",
      data: hourTraffic.value.map((r) => r.c),
      barWidth: 14,
      itemStyle: {
        borderRadius: [3, 3, 0, 0],
        color: { x: 0, y: 0, x2: 0, y2: 1, colorStops: [
          { offset: 0, color: "#35c6ff" }, { offset: 1, color: "rgba(0,136,240,0.2)" }
        ] }
      }
    }]
  };
});

const avgOption = computed(() => {
  if (!avgByPort.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 46, right: 20, top: 10, bottom: 22 },
    xAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    yAxis: { type: "category", data: avgByPort.value.map((r) => r.port_code), axisLabel: { color: screenColors.text, fontSize: 11 } },
    series: [{
      type: "bar",
      data: avgByPort.value.map((r) => r.avg_minutes),
      barWidth: 12,
      itemStyle: { borderRadius: 6, color: "#35c6ff" },
      label: { show: true, position: "right", color: screenColors.text, fontSize: 10, formatter: "{c}分" }
    }]
  };
});

const pieOption = computed(() => ({
  backgroundColor: "transparent",
  tooltip: { trigger: "item" },
  legend: { textStyle: { color: screenColors.text, fontSize: 11 }, bottom: 0 },
  series: [{
    type: "pie",
    radius: ["42%", "66%"],
    center: ["50%", "44%"],
    label: { show: false },
    data: [
      { name: "入境", value: pieData.value.inbound, itemStyle: { color: "#35c6ff" } },
      { name: "出境", value: pieData.value.outbound, itemStyle: { color: "#ffd04b" } }
    ]
  }]
}));

const rangeOption = computed(() => {
  if (!Object.keys(rangeDist.value).length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 10, top: 16, bottom: 22 },
    xAxis: { type: "category", data: ["<1h", "1-3h", "3-8h", ">8h"], axisLabel: { color: screenColors.text }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [{
      type: "bar",
      data: [
        { value: rangeDist.value.lt1h || 0, itemStyle: { color: "#52c41a" } },
        { value: rangeDist.value.h1_3 || 0, itemStyle: { color: "#35c6ff" } },
        { value: rangeDist.value.h3_8 || 0, itemStyle: { color: "#faad14" } },
        { value: rangeDist.value.gt8h || 0, itemStyle: { color: "#e5484d" } }
      ],
      barWidth: 26,
      itemStyle: { borderRadius: [4, 4, 0, 0] }
    }]
  };
});
</script>

<style scoped lang="scss">
.an-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
  .an-summary {
    margin-left: auto;
    color: rgba(207, 233, 255, 0.7);
    font-size: 13px;
    b { font-size: 17px; font-family: Consolas, monospace; color: #35c6ff; margin: 0 2px;
      &.good { color: #52c41a; }
      &.warn { color: #e5484d; }
    }
  }
  :deep(.ant-radio-button-wrapper) {
    background: transparent;
    border-color: rgba(0, 136, 240, 0.4);
    color: #cfe9ff;
    &:before { background: transparent; }
    &.ant-radio-button-wrapper-checked { background: rgba(0, 136, 240, 0.35); border-color: #0088f0; }
  }
}
.an-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 10px;
  .an-panel { min-width: 0; min-height: 0; }
}
</style>
