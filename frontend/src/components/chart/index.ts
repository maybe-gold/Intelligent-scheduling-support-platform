import type { App } from "vue";
import Chart from "./Chart.vue";

// 全局注册 <Chart> / <VChart>
export function registerChart(app: App) {
  app.component("Chart", Chart);
  app.component("VChart", Chart);
}
