<template>
  <ScreenLayout title="商品淡旺季分析" :show-select="false">
    <div class="pd-toolbar">
      <a-radio-group v-model:value="direction" size="small" button-style="solid">
        <a-radio-button value="I">进口</a-radio-button>
        <a-radio-button value="E">出口</a-radio-button>
      </a-radio-group>
      <a-select v-model:value="quarter" size="small" style="width: 110px" placeholder="请选择季度"
        :options="['Q1','Q2','Q3','Q4'].map(q=>({label:q+'季度',value:q}))" />
      <span class="pd-tip">季度 × Top10 贸易量排名（按价格 × 季节权重估算）</span>
    </div>

    <!-- Top10 排名表（大屏深色表格风格，点击行切换右侧季度图） -->
    <div class="pd-main">
      <div class="pd-table">
        <PanelBox title="商品季度贸易量排名">
          <div class="rank-table" v-if="ranked.length">
            <div class="rank-head">
              <span>排名</span><span>商品名称</span><span>类别</span>
              <span>季度权重</span><span>平均单价</span><span>贸易量估算</span>
            </div>
            <div class="rank-body">
              <div
                v-for="r in ranked"
                :key="r.id"
                class="rank-row"
                :class="{ active: selected?.id === r.id }"
                @click="selected = r"
              >
                <span>
                  <span class="rank-badge" :class="`r${r.rank}`">{{ r.rank }}</span>
                </span>
                <span class="rp-name">{{ r.name }}</span>
                <span>{{ r.category }}</span>
                <span>{{ seasonWeight(r) }}</span>
                <span class="hl">{{ r[direction === "I" ? "avg_import" : "avg_export"] }}</span>
                <span class="rp-amount">
                  <div class="amount-bar">
                    <div class="ab-inner" :style="{ width: barWidth(r) + '%' }"></div>
                    <span>{{ r.amount }}</span>
                  </div>
                </span>
              </div>
            </div>
            <div class="rank-tip">点击行切换右侧季度图</div>
          </div>
        </PanelBox>
      </div>

      <!-- 选中商品季度图 -->
      <div class="pd-chart">
        <PanelBox :title="`${selected?.name || '商品'} 四季度${direction === 'I' ? '进口' : '出口'}量统计`">
          <Chart :option="seasonOption" v-if="seasonOption" />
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

const direction = ref("I");
const quarter = ref(currentQuarter());
const items = ref<any[]>([]);
const selected = ref<any>(null);

function currentQuarter() {
  return "Q" + (Math.floor(new Date().getMonth() / 3) + 1);
}

function parseSeason(json: any): Record<string, number> {
  if (!json) return {};
  if (typeof json === "object" && !Array.isArray(json)) return json;
  try { return JSON.parse(json); } catch (e) { return {}; }
}

function seasonWeight(row: any) {
  const s = parseSeason(row.season_json);
  return `${s[quarter.value] ?? "-"} ×`;
}

const ranked = computed(() => {
  const priceKey = direction.value === "I" ? "avg_import" : "avg_export";
  return items.value
    .map((r) => {
      const s = parseSeason(r.season_json);
      const w = Number(s[quarter.value] || 0);
      const price = Number(r[priceKey] || 0);
      return { ...r, amount: Math.round(price * w * 100) / 100, weight: w };
    })
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10)
    .map((r, i) => ({ ...r, rank: i + 1 }));
});

const maxAmount = computed(() => ranked.value[0]?.amount || 1);
function barWidth(row: any) {
  return Math.max(4, Math.round((row.amount / maxAmount.value) * 100));
}

const seasonOption = computed(() => {
  const row = selected.value || ranked.value[0];
  if (!row) return null;
  const s = parseSeason(row.season_json);
  const price = Number(direction.value === "I" ? row.avg_import : row.avg_export) || 0;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 44, right: 14, top: 20, bottom: 22 },
    xAxis: { type: "category", data: ["一季度", "二季度", "三季度", "四季度"], axisLabel: { color: screenColors.text }, axisLine: { lineStyle: { color: screenColors.axis } } },
    yAxis: { type: "value", name: "吨", nameTextStyle: { color: "rgba(207,233,255,.5)" }, splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } }, axisLabel: { color: screenColors.text, fontSize: 10 } },
    series: [{
      type: "bar",
      data: ["Q1", "Q2", "Q3", "Q4"].map((q) => ({
        value: Math.round(price * Number(s[q] || 0)),
        itemStyle: { color: q === quarter.value ? "#ffd04b" : "#35c6ff", borderRadius: [4, 4, 0, 0] }
      })),
      barWidth: 34
    }]
  };
});

async function load() {
  try {
    items.value = (await http.get("/goodsStat/topProducts", { params: { direction: direction.value } })) as any;
    if (!selected.value && ranked.value.length) selected.value = ranked.value[0];
  } catch (e) { /* ignore */ }
}
usePolling(load, 120);
</script>

<style scoped lang="scss">
.pd-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 10px;
  .pd-tip { margin-left: auto; color: rgba(207,233,255,0.4); font-size: 12px; }
  :deep(.ant-radio-button-wrapper) {
    background: transparent; border-color: rgba(0,136,240,0.4); color: #cfe9ff;
    &:before { background: transparent; }
    &.ant-radio-button-wrapper-checked { background: rgba(0,136,240,0.35); border-color: #0088f0; }
  }
}
.pd-main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 10px;
  .pd-table, .pd-chart { min-width: 0; min-height: 0; }
}
.rank-badge {
  display: inline-block;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  line-height: 22px;
  text-align: center;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  background: #6c7883;
  &.r1 { background: #faad14; }
  &.r2 { background: #bfbfbf; }
  &.r3 { background: #d48265; }
}
/* 大屏深色表格（与首页申报通关表格同风格） */
.rank-table {
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  .rank-head,
  .rank-row {
    display: grid;
    grid-template-columns: 0.7fr 1.3fr 0.9fr 0.9fr 0.9fr 1.7fr;
    padding: 0 8px;
    align-items: center;
    text-align: center;
  }
  .rank-head {
    color: #35c6ff;
    font-size: 12px;
    height: 28px;
    background: linear-gradient(90deg, rgba(0, 136, 240, 0.25), rgba(0, 136, 240, 0.08));
    border-radius: 4px;
    flex-shrink: 0;
  }
  .rank-body {
    flex: 1;
    overflow-y: auto;
    &::-webkit-scrollbar {
      width: 4px;
    }
    &::-webkit-scrollbar-thumb {
      background: rgba(0, 136, 240, 0.35);
      border-radius: 2px;
    }
  }
  .rank-row {
    color: rgba(207, 233, 255, 0.85);
    font-size: 13px;
    height: 38px;
    border-bottom: 1px dashed rgba(0, 136, 240, 0.15);
    cursor: pointer;
    &:hover {
      background: linear-gradient(90deg, rgba(0, 136, 240, 0.2), transparent);
    }
    &.active {
      background: linear-gradient(90deg, rgba(0, 136, 240, 0.3), transparent);
      border-left: 2px solid #35c6ff;
      .rp-name {
        color: #fff;
      }
    }
    .rp-name {
      text-align: left;
      color: rgba(207, 233, 255, 0.95);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .hl {
      color: #35c6ff;
      font-family: Consolas, monospace;
    }
    .rp-amount {
      padding: 0 4px;
    }
  }
  .rank-tip {
    position: absolute;
    right: 4px;
    bottom: 2px;
    font-size: 11px;
    color: rgba(207, 233, 255, 0.4);
  }
}
.amount-bar {
  position: relative;
  height: 16px;
  background: rgba(0, 136, 240, 0.1);
  border-radius: 3px;
  overflow: hidden;
  .ab-inner {
    height: 100%;
    background: linear-gradient(90deg, rgba(0, 136, 240, 0.7), rgba(53, 198, 255, 0.7));
    border-radius: 3px;
    float: left;
  }
  span {
    position: absolute;
    left: 8px;
    top: 0;
    line-height: 16px;
    font-size: 11px;
    color: #cfe9ff;
    font-family: Consolas, monospace;
  }
}
</style>
