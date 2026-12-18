<template>
  <div class="fictional-map">
  <Chart v-if="option" ref="chartRef" :option="option" class="map-chart" />
    <a-empty v-else :image="simpleImg" description="地图数据未生成（npm run geo）" class="map-empty" />
  </div>
</template>

<script setup lang="ts">
// 云岭省虚构地图：echarts geo + 8 口岸流光光标 + 点击跳转国门大屏
import { Empty } from "ant-design-vue";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import * as echarts from "echarts";
import geoJson from "@/assets/geo/yunling.json";
import portsData from "@/assets/geo/ports.json";
import { screenColors } from "@/utils/chartTheme";

const router = useRouter();
const simpleImg = Empty.PRESENTED_IMAGE_SIMPLE;
const option = ref<any>(null);
const chartRef = ref<any>(null);
let timer: any = null;

// 主口岸闪烁更强
const MAIN_PORT = "XSMG";

onMounted(() => {
  echarts.registerMap("yunling", geoJson as any);
  const ports = portsData as any[];
  option.value = {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      backgroundColor: "rgba(0,41,79,0.9)",
      borderColor: screenColors.primary,
      textStyle: { color: screenColors.text },
      formatter: (p: any) => {
        if (p.seriesType === "effectScatter" && p.data?.value) {
          const d = p.data;
          return `<b>${d.name?.[0] ?? ""}</b><br/>设计能力：${d.value[2] ?? "-"} 辆/日<br/>通道数：${d.channelCount ?? "-"}<br/>点击进入国门大屏`;
        }
        return p.name;
      }
    },
    geo: {
      map: "yunling",
      roam: false,
      zoom: 1.12,
      itemStyle: {
        areaColor: "rgba(0, 136, 240, 0.12)",
        borderColor: "#1f7efe",
        borderWidth: 1.2,
        shadowColor: "rgba(0, 136, 240, 0.4)",
        shadowBlur: 16
      },
      emphasis: {
        itemStyle: { areaColor: "rgba(0, 136, 240, 0.3)" },
        label: { color: screenColors.text }
      },
      label: { show: true, color: "rgba(207,233,255,0.55)", fontSize: 11 }
    },
    series: [
      // 口岸流光光标
      {
        type: "effectScatter",
        coordinateSystem: "geo",
        data: ports.map((p) => ({
          name: [p.name, p.code],
          value: [p.lon, p.lat, p.designCapacity],
          code: p.code,
          channelCount: p.channelCount,
          symbolSize: p.code === MAIN_PORT ? 14 : 9
        })),
        symbolSize: 10,
        rippleEffect: { scale: 3.2, brushType: "stroke" },
        itemStyle: {
          color: (p: any) => (p.data.code === MAIN_PORT ? "#ffd04b" : screenColors.bright)
        },
        label: {
          show: true,
          formatter: (p: any) => p.data.name[0],
          position: "right",
          color: screenColors.text,
          fontSize: 12,
          textBorderColor: "#091f29",
          textBorderWidth: 2
        },
        zlevel: 2
      },
      // 主口岸→其他口岸连线（视觉装饰）
      {
        type: "lines",
        coordinateSystem: "geo",
        zlevel: 1,
        lineStyle: { color: "rgba(53,198,255,0.35)", width: 1, curveness: 0.25 },
        effect: { show: true, period: 5, trailLength: 0.15, symbol: "arrow", symbolSize: 4, color: "#35c6ff" },
        data: ports
          .filter((p) => p.code !== MAIN_PORT)
          .map((p) => ({
            coords: [
              [p.lon, p.lat],
              [ports.find((x) => x.code === MAIN_PORT)!.lon, ports.find((x) => x.code === MAIN_PORT)!.lat]
            ]
          }))
      }
    ]
  };

  // 点击口岸 → 国门大屏
  setTimeout(() => {
    const chart = chartRef.value?.chart();
    if (chart) {
      chart.on("click", (p: any) => {
        if (p.seriesType === "effectScatter") {
          router.push({ path: "/voucher/gateway", query: { port: p.data.code } });
        }
      });
    }
  }, 300);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped lang="scss">
.fictional-map {
  width: 100%;
  height: 100%;
  .map-chart { width: 100%; height: 100%; }
  .map-empty { margin-top: 30vh; }
}
</style>
