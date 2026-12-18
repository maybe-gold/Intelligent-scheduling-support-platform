<template>
  <div ref="elRef" class="widget-chart"></div>
</template>

<script setup lang="ts">
// 低代码大屏图表部件：
// - 未绑定数据来源(source) → 11 种类型的演示数据
// - 绑定数据来源(source + metric) → 拉取真实后端统计数据，30s 轮询刷新
import * as echarts from "echarts";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import { getChartSource } from "@/utils/chartDataSources";

const props = defineProps<{
  type?: string;
  source?: string;
  metric?: string;
}>();

const elRef = ref<HTMLDivElement>();
let chart: echarts.ECharts | null = null;
let ro: ResizeObserver | null = null;
const chartData = ref<any>(null);

const CYAN = "#35c6ff";
const GOLD = "#ffd04b";
const AXIS_TEXT = { color: "#9fd4ff", fontSize: 10 };
const AXIS_LINE = { lineStyle: { color: "rgba(53,198,255,0.4)" } };
const SPLIT = { lineStyle: { color: "rgba(53,198,255,0.15)" } };

// ---------- 演示数据构造器（未绑定数据来源时） ----------
const DEMO_BUILDERS: Record<string, () => any> = {
  bar: () => ({
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 12, top: 24, bottom: 22 },
    xAxis: { type: "category", data: ["一季度", "二季度", "三季度", "四季度"], axisLabel: AXIS_TEXT, axisLine: AXIS_LINE },
    yAxis: { type: "value", splitLine: SPLIT, axisLabel: AXIS_TEXT },
    series: [{ type: "bar", data: [420, 680, 590, 860], itemStyle: { color: CYAN, borderRadius: [3, 3, 0, 0] }, barWidth: "46%" }]
  }),
  line: () => ({
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 12, top: 24, bottom: 22 },
    xAxis: { type: "category", boundaryGap: false, data: ["1月", "2月", "3月", "4月", "5月", "6月"], axisLabel: AXIS_TEXT, axisLine: AXIS_LINE },
    yAxis: { type: "value", splitLine: SPLIT, axisLabel: AXIS_TEXT },
    series: [{ type: "line", data: [320, 480, 380, 620, 540, 700], smooth: true, lineStyle: { color: GOLD, width: 2 }, itemStyle: { color: GOLD }, areaStyle: { color: "rgba(53,198,255,0.15)" } }]
  }),
  pie: () => ({
    tooltip: { trigger: "item" },
    legend: { bottom: 0, textStyle: { color: "#9fd4ff", fontSize: 10 } },
    series: [{
      type: "pie",
      radius: ["38%", "62%"],
      center: ["50%", "44%"],
      label: { show: false },
      data: [
        { name: "机电产品", value: 420 },
        { name: "鲜果蔬", value: 310 },
        { name: "食品加工", value: 260 },
        { name: "矿产品", value: 180 }
      ],
      itemStyle: { borderColor: "#062038", borderWidth: 2 }
    }]
  }),
  scatter: () => ({
    tooltip: { trigger: "item" },
    grid: { left: 40, right: 16, top: 24, bottom: 24 },
    xAxis: { type: "value", name: "申报时长(h)", nameTextStyle: AXIS_TEXT, splitLine: SPLIT, axisLabel: AXIS_TEXT },
    yAxis: { type: "value", name: "通关时长(h)", nameTextStyle: AXIS_TEXT, splitLine: SPLIT, axisLabel: AXIS_TEXT },
    series: [{
      type: "scatter",
      symbolSize: (v: number[]) => 6 + (v[1] / 24) * 12,
      data: Array.from({ length: 40 }, (_, i) => [4 + Math.random() * 16, 4 + Math.random() * 20, i]),
      itemStyle: { color: CYAN, opacity: 0.75 }
    }]
  }),
  radar: () => ({
    radar: {
      indicator: [
        { name: "通关效率", max: 100 }, { name: "设备完好", max: 100 }, { name: "预警处置", max: 100 },
        { name: "数据质量", max: 100 }, { name: "企业满意度", max: 100 }, { name: "运力保障", max: 100 }
      ],
      radius: "62%",
      splitArea: { areaStyle: { color: ["rgba(53,198,255,0.04)", "rgba(53,198,255,0.08)"] } },
      axisLine: { lineStyle: { color: "rgba(53,198,255,0.3)" } },
      splitLine: { lineStyle: { color: "rgba(53,198,255,0.25)" } },
      axisName: { color: "#9fd4ff", fontSize: 10 }
    },
    series: [{
      type: "radar",
      data: [
        { value: [86, 92, 74, 88, 79, 90], name: "本口岸", areaStyle: { color: "rgba(53,198,255,0.35)" }, lineStyle: { color: CYAN } },
        { value: [70, 78, 82, 66, 88, 72], name: "全省均值", lineStyle: { color: GOLD } }
      ],
      symbol: "circle",
      symbolSize: 4
    }],
    legend: { bottom: 0, textStyle: { color: "#9fd4ff", fontSize: 10 } }
  }),
  gauge: () => ({
    series: [{
      type: "gauge",
      startAngle: 210,
      endAngle: -30,
      min: 0,
      max: 100,
      progress: { show: true, width: 12, itemStyle: { color: CYAN } },
      axisLine: { lineStyle: { width: 12, color: [[1, "rgba(53,198,255,0.15)"]] } },
      axisTick: { show: false },
      splitLine: { length: 8, lineStyle: { color: "rgba(53,198,255,0.4)" } },
      axisLabel: { color: "#9fd4ff", fontSize: 9, distance: 18 },
      pointer: { itemStyle: { color: GOLD }, width: 4 },
      anchor: { show: true, size: 12, itemStyle: { color: GOLD } },
      detail: { valueAnimation: true, fontSize: 22, color: "#d5f2ff", offsetCenter: [0, "62%"], formatter: "{value} 分" },
      data: [{ value: 86 }]
    }]
  }),
  funnel: () => ({
    tooltip: { trigger: "item" },
    series: [{
      type: "funnel",
      left: "10%",
      top: 20,
      bottom: 10,
      width: "80%",
      min: 0,
      max: 100,
      gap: 4,
      label: { color: "#d5f2ff", fontSize: 11, position: "inside" },
      data: [
        { value: 100, name: "预约申报" },
        { value: 80, name: "到场候检" },
        { value: 62, name: "一道卡核放" },
        { value: 45, name: "查验放行" },
        { value: 30, name: "出境离场" }
      ],
      itemStyle: { borderColor: "#062038", borderWidth: 1 }
    }]
  }),
  candlestick: () => ({
    tooltip: { trigger: "axis" },
    grid: { left: 44, right: 12, top: 20, bottom: 22 },
    xAxis: { type: "category", data: ["12-01", "12-02", "12-03", "12-04", "12-05", "12-06", "12-08", "12-09"], axisLabel: AXIS_TEXT, axisLine: AXIS_LINE },
    yAxis: { type: "value", scale: true, splitLine: SPLIT, axisLabel: AXIS_TEXT },
    series: [{
      type: "candlestick",
      data: [
        [66, 72, 63, 74], [74, 70, 68, 76], [76, 80, 74, 82], [82, 78, 75, 84],
        [78, 85, 77, 87], [85, 88, 82, 90], [88, 84, 81, 91], [84, 92, 83, 95]
      ],
      itemStyle: { color: "#e5484d", color0: "#52c41a", borderColor: "#e5484d", borderColor0: "#52c41a" }
    }]
  }),
  heatmap: () => ({
    tooltip: { position: "top", formatter: (p: any) => `${p.data[0]} ${p.data[1]}<br/>车流：${p.data[2]}` },
    grid: { left: 60, right: 16, top: 16, bottom: 60 },
    xAxis: { type: "category", data: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"], axisLabel: AXIS_TEXT, axisLine: AXIS_LINE },
    yAxis: { type: "category", data: ["6时", "10时", "14时", "18时", "22时"], axisLabel: AXIS_TEXT },
    visualMap: {
      min: 0,
      max: 100,
      calculable: true,
      orient: "horizontal",
      left: "center",
      bottom: 4,
      textStyle: { color: "#9fd4ff", fontSize: 10 },
      inRange: { color: ["rgba(53,198,255,0.15)", "#35c6ff", "#ffd04b"] }
    },
    series: [{
      type: "heatmap",
      data: [].concat(
        ...["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map((_d, di) =>
          ["6时", "10时", "14时", "18时", "22时"].map((_h, hi) => [di, hi, Math.round(20 + Math.random() * 80 + (hi === 2 ? 15 : 0))])
        )
      ),
      label: { show: false }
    }]
  }),
  sankey: () => ({
    tooltip: { trigger: "item" },
    series: [{
      type: "sankey",
      top: 12,
      bottom: 12,
      emphasis: { focus: "adjacency" },
      data: [
        { name: "预约申报" }, { name: "一道卡" }, { name: "查验区" }, { name: "二道卡" }, { name: "出境" },
        { name: "退回" }
      ],
      links: [
        { source: "预约申报", target: "一道卡", value: 120 },
        { source: "一道卡", target: "查验区", value: 40 },
        { source: "一道卡", target: "二道卡", value: 70 },
        { source: "查验区", target: "二道卡", value: 38 },
        { source: "二道卡", target: "出境", value: 100 },
        { source: "查验区", target: "退回", value: 2 }
      ],
      lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.5 },
      itemStyle: { color: CYAN, borderColor: "#062038" },
      label: { color: "#d5f2ff", fontSize: 10 }
    }]
  }),
  gantt: () => {
    const tasks = [
      { name: "需求确认", start: "2026-12-01", end: "2026-12-03", color: CYAN },
      { name: "路线规划", start: "2026-12-03", end: "2026-12-06", color: "#52c41a" },
      { name: "在途运输", start: "2026-12-06", end: "2026-12-12", color: GOLD },
      { name: "到场查验", start: "2026-12-12", end: "2026-12-14", color: "#e5484d" },
      { name: "交付结算", start: "2026-12-14", end: "2026-12-16", color: "#b37feb" }
    ];
    return {
      tooltip: { formatter: (p: any) => `${p.name}<br/>${p.value[1]} ~ ${p.value[2]}` },
      grid: { left: 90, right: 40, top: 20, bottom: 40 },
      xAxis: { type: "time", axisLabel: { ...AXIS_TEXT, formatter: "{MM}-{dd}" }, axisLine: AXIS_LINE },
      yAxis: { type: "category", data: tasks.map((t) => t.name).reverse(), axisLabel: { color: "#9fd4ff", fontSize: 10 }, axisLine: AXIS_LINE },
      series: [{
        type: "custom",
        renderItem: (_params: any, api: any) => {
          const categoryIndex = api.value(0);
          const start = api.coord([api.value(1), categoryIndex]);
          const end = api.coord([api.value(2), categoryIndex]);
          const barHeight = Math.min(api.size([0, 1])[1] * 0.45, 22);
          return {
            type: "rect",
            shape: { x: start[0], y: start[1] - barHeight / 2, width: end[0] - start[0], height: barHeight },
            style: { fill: tasks[categoryIndex].color }
          };
        },
        encode: { x: [1, 2], y: 0 },
        data: tasks.map((t, i) => ({
          name: t.name,
          value: [i, t.start, t.end],
          itemStyle: { color: t.color }
        }))
      }]
    };
  }
};

// ---------- 真实数据源渲染 ----------
function renderFromSource(data: any, type: string, metric: string, sourceKey: string) {
  const src = getChartSource(sourceKey);
  if (!src) return false;
  const built = src.build(data || [], metric || src.metrics[0]?.key || "", type);

  if (type === "pie") {
    const pieData = built.series[0]?.data || [];
    chart?.setOption(
      {
        backgroundColor: "transparent",
        tooltip: { trigger: "item" },
        legend: { bottom: 0, textStyle: { color: "#9fd4ff", fontSize: 10 } },
        series: [{
          type: "pie",
          radius: ["38%", "62%"],
          center: ["50%", "44%"],
          label: { show: false },
          data: pieData,
          itemStyle: { borderColor: "#062038", borderWidth: 2 }
        }]
      },
      true
    );
    return true;
  }

  if (type === "gauge") {
    const val = Number(built.series[0]?.data?.[0] || 0);
    chart?.setOption(
      {
        backgroundColor: "transparent",
        series: [{
          type: "gauge",
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          progress: { show: true, width: 12, itemStyle: { color: CYAN } },
          axisLine: { lineStyle: { width: 12, color: [[1, "rgba(53,198,255,0.15)"]] } },
          axisTick: { show: false },
          axisLabel: { color: "#9fd4ff", fontSize: 9, distance: 18 },
          detail: { valueAnimation: true, fontSize: 22, color: "#d5f2ff", offsetCenter: [0, "62%"], formatter: "{value}%" },
          data: [{ value: val }]
        }]
      },
      true
    );
    return true;
  }

  chart?.setOption(
    {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis" },
      legend:
        built.series.length > 1
          ? { bottom: 0, textStyle: { color: "#9fd4ff", fontSize: 10 } }
          : undefined,
      grid: { left: 44, right: 16, top: 24, bottom: built.series.length > 1 ? 40 : 24 },
      xAxis: {
        type: "category",
        data: built.categories || [],
        axisLabel: {
          ...AXIS_TEXT,
          interval: 0,
          rotate: (built.categories || []).length > 6 ? 30 : 0
        },
        axisLine: AXIS_LINE
      },
      yAxis: { type: "value", splitLine: SPLIT, axisLabel: AXIS_TEXT },
      series: built.series.map((s) => ({
        type: type === "line" ? "line" : "bar",
        name: s.name,
        data: s.data,
        smooth: type === "line",
        barWidth: "46%",
        itemStyle: { borderRadius: type === "bar" ? [3, 3, 0, 0] : 0 }
      }))
    },
    true
  );
  return true;
}

function render() {
  if (!chart) return;
  const t = props.type || "bar";
  if (props.source && chartData.value) {
    const handled = renderFromSource(chartData.value, t, props.metric || "", props.source);
    if (handled) return;
  }
  const builder = DEMO_BUILDERS[t] || DEMO_BUILDERS.bar;
  chart.setOption(builder(), true);
}

// ---------- 数据拉取（30s 轮询，跟随大屏活性引擎节奏） ----------
async function loadData() {
  const src = getChartSource(props.source);
  if (!src) return;
  const params = typeof src.params === "function" ? src.params() : src.params || {};
  try {
    chartData.value = await http.get(src.endpoint, { params });
    render();
  } catch {
    /* 拉取失败保持旧数据 */
  }
}

usePolling(loadData, 30);

watch([() => props.source, () => props.metric], () => {
  loadData();
  render();
});
watch(() => props.type, render);

// ---------- 生命周期 ----------
onMounted(() => {
  chart = echarts.init(elRef.value!);
  if (props.source) loadData();
  render();
  ro = new ResizeObserver(() => chart?.resize());
  ro.observe(elRef.value!);
});

onBeforeUnmount(() => {
  ro?.disconnect();
  chart?.dispose();
  chart = null;
});
</script>

<style scoped lang="scss">
.widget-chart {
  width: 100%;
  height: 100%;
}
</style>
