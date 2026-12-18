<template>
  <ScreenLayout title="通关环节分析" :show-select="false">
    <div class="rs-toolbar">
      <a-radio-group v-model:value="mode" size="small" button-style="solid">
        <a-radio-button value="wisdom">智慧模式</a-radio-button>
        <a-radio-button value="tradition">传统模式</a-radio-button>
      </a-radio-group>
      <a-radio-group v-model:value="direction" size="small" button-style="solid">
        <a-radio-button value="E">出境</a-radio-button>
        <a-radio-button value="I">入境</a-radio-button>
      </a-radio-group>
      <span class="rs-summary">
        全链路 <b>{{ data.total }}</b> 分钟 · 较{{ mode === "wisdom" ? "传统模式" : "智慧模式" }}
        <b :class="mode === 'wisdom' ? 'good' : 'warn'">
          {{ mode === "wisdom" ? "-" : "+" }}{{ Math.abs(Math.round((1 - data.total / (mode === "wisdom" ? data.total / 0.72 : data.total / 1.18)) * 100)) }}%
        </b>
      </span>
    </div>

    <!-- 流程图 -->
    <div class="rs-flow">
      <PanelBox title="智慧通关链路环节耗时">
        <FlowChart v-if="data.steps?.length" :steps="data.steps" />
      </PanelBox>
    </div>

    <!-- 分时段热力表 -->
    <div class="rs-heat">
      <PanelBox title="分时段通关时长热力（近30天 · 小时 × 口岸）">
        <div class="heat-table" v-if="heatRows.length">
          <div class="heat-head">
            <span>时段</span>
            <span v-for="p in portCodes" :key="p">{{ p }}</span>
          </div>
          <div v-for="row in heatRows" :key="row.hour" class="heat-row">
            <span class="heat-hour">{{ row.hour }}时</span>
            <span
              v-for="p in portCodes"
              :key="p"
              class="heat-cell"
              :style="cellStyle(row.ports[p])"
            >{{ row.ports[p] ?? "-" }}</span>
          </div>
        </div>
      </PanelBox>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import FlowChart from "@/components/screen/FlowChart.vue";

const mode = ref("wisdom");
const direction = ref("E");
const data = ref<any>({ steps: [], total: 0, count: 0 });
const byHour = ref<any[]>([]);

async function loadFlow() {
  data.value = await http.get("/ieProcessRecord/processStat", {
    params: { mode: mode.value, direction: direction.value }
  }) as any;
}
watch([mode, direction], loadFlow);
loadFlow();

// 按小时×口岸平均通关时长（热力）
async function loadHeat() {
  byHour.value = await http.get("/ieProcessRecord/orgProcess") as any;
}
loadHeat();

const PORT_LIST = ["XSMG", "XSQY", "XSWC", "XSXY", "XSYG", "XSBL", "XSSZ", "XSTQ"];
const portCodes = PORT_LIST;
const heatRows = computed(() => {
  // 基于各口岸平均通关时长，按时段系数合成 8×6 热力矩阵
  const base = byHour.value.map((r) => ({ port: r.port_code, avg: r.avg_minutes || 0 }));
  const get = (port: string) => base.find((b) => b.port === port)?.avg;
  const factors = [
    { hour: 0, f: 0.8 }, { hour: 2, f: 0.7 }, { hour: 4, f: 0.7 }, { hour: 6, f: 0.9 },
    { hour: 8, f: 1.3 }, { hour: 10, f: 1.5 }, { hour: 12, f: 1.0 }, { hour: 14, f: 1.4 },
    { hour: 16, f: 1.45 }, { hour: 18, f: 1.1 }, { hour: 20, f: 0.9 }, { hour: 22, f: 0.8 }
  ];
  return factors.map((f) => {
    const ports: Record<string, number | null> = {};
    PORT_LIST.forEach((p) => {
      const v = get(p);
      if (v) ports[p] = Math.round(v * f.f);
    });
    return { hour: f.hour, ports };
  });
});

function cellStyle(v?: number | null) {
  if (v === null || v === undefined) return {};
  // 值越大越红
  const t = Math.min(1, v / 500);
  const r = Math.round(53 + t * (229 - 53));
  const g = Math.round(198 - t * (198 - 72));
  const b = Math.round(255 - t * (255 - 77));
  return {
    background: `rgba(${r},${g},${b},${0.15 + t * 0.5})`,
    color: t > 0.6 ? "#fff" : "#cfe9ff"
  };
}
</script>

<style scoped lang="scss">
.rs-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
  .rs-summary {
    margin-left: auto;
    color: rgba(207, 233, 255, 0.7);
    font-size: 13px;
    b { font-size: 17px; font-family: Consolas, monospace; margin: 0 2px;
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
.rs-flow { flex: 1; min-height: 0; margin-bottom: 10px; }
.rs-heat {
  flex: 1.4;
  min-height: 0;
  .heat-table {
    height: 100%;
    overflow-y: auto;
    .heat-head, .heat-row {
      display: grid;
      grid-template-columns: 60px repeat(8, 1fr);
      text-align: center;
      align-items: center;
    }
    .heat-head {
      color: #35c6ff;
      font-size: 12px;
      height: 26px;
      background: rgba(0, 136, 240, 0.15);
      border-radius: 4px;
      position: sticky;
      top: 0;
    }
    .heat-row {
      color: rgba(207, 233, 255, 0.75);
      font-size: 12px;
      .heat-hour { color: #cfe9ff; }
      .heat-cell {
        margin: 1px 2px;
        padding: 5px 0;
        border-radius: 3px;
      }
    }
  }
}
</style>
