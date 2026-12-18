<template>
  <ScreenLayout
    title="星枢口岸智能调度指挥大屏"
    :hide-back="true"
    :show-select="!embedded"
    :class="{ 'embed-mode': embedded }"
  >
    <!-- 顶部运行状态条 -->
    <div class="vm-statusbar">
      <div class="vs-left">
        <span class="vs-title">公路口岸运行情况</span>
        <span class="vs-item smooth"><span class="dot"></span>顺畅通行 <b>{{ congestion.LOW }}</b> 个</span>
        <span class="vs-item slow"><span class="dot"></span>缓慢通行 <b>{{ congestion.MIDDLE }}</b> 个</span>
        <span class="vs-item jam"><span class="dot"></span>拥堵 <b>{{ congestion.HIGH }}</b> 个</span>
      </div>
      <div class="vs-right">
        <span class="vs-item">今日放行 <b>{{ todayTotal }}</b> 辆次</span>
        <span class="vs-item">实时在场 <b>{{ inField }}</b> 辆</span>
      </div>
    </div>

    <!-- 三栏主体 -->
    <div class="vm-main">
      <!-- 左栏 -->
      <div class="vm-col">
        <div class="vm-cell"><VehicleIE /></div>
        <div class="vm-cell"><PassTimeBox /></div>
        <div class="vm-cell"><AverageFlow /></div>
      </div>

      <!-- 中央：地图 + 滚动表 -->
      <div class="vm-center">
        <!-- 卫星底图：VITE_MAP_PROVIDER 切换 google（国际）/ tianditu（国内） -->
        <div class="vm-map">
          <TianDiMap v-if="MAP_PROVIDER === 'tianditu'" />
          <GoogleMap v-else />
        </div>
        <div class="vm-table">
          <PanelBox title="申报通关车辆情况">
            <div class="apt-table" v-if="appointRows.length">
              <div class="apt-head">
                <span>口岸名称</span><span>通关能力</span><span>预约车辆</span>
                <span>出入境车辆</span><span>大贸</span><span>互市</span>
              </div>
              <vue3-seamless-scroll :list="appointRows" :step="0.35" hover class="apt-scroll">
                <div v-for="row in appointRows" :key="row.code" class="apt-row" @click="goGateway(row.code)">
                  <span class="ar-port">{{ row.name }} <em>{{ row.code }}</em></span>
                  <span>{{ dash(row.capacity) }} 辆/日</span>
                  <span class="hl">{{ dash(row.appoint) }}</span>
                  <span class="hl">{{ dash(row.passed) }}</span>
                  <span>{{ dash(row.big_trade) }}</span>
                  <span>{{ dash(row.mutual) }}</span>
                </div>
              </vue3-seamless-scroll>
              <div class="apt-tip">悬停暂停滚动 · 点击行进入国门大屏</div>
            </div>
          </PanelBox>
        </div>
      </div>

      <!-- 右栏 -->
      <div class="vm-col">
        <div class="vm-cell"><DispatchStat /></div>
        <div class="vm-cell"><WarningBox :port="currentPort" /></div>
        <div class="vm-cell"><LatestWarning /></div>
      </div>
    </div>
  </ScreenLayout>
  <DemoGuide />
</template>

<script setup lang="ts">
// 星枢口岸智能调度指挥大屏（首页）——复刻原 voucher/manage 三栏布局
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import { dash } from "@/utils/format";
import DemoGuide from "@/components/DemoGuide.vue";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import GoogleMap from "@/components/map/GoogleMap.vue";
import TianDiMap from "@/components/map/TianDiMap.vue";
import { MAP_PROVIDER } from "@/config/map";
import PanelBox from "./components/PanelBox.vue";
import VehicleIE from "./components/VehicleIE.vue";
import PassTimeBox from "./components/PassTimeBox.vue";
import AverageFlow from "./components/AverageFlow.vue";
import DispatchStat from "./components/DispatchStat.vue";
import WarningBox from "./components/WarningBox.vue";
import LatestWarning from "./components/LatestWarning.vue";
import { DEFAULT_MODEL_VALUE } from "@/config/models";

// 空闲预取国门大屏：路由代码块（含 three.js 引擎）+ 默认模型提前拉取，
// 首次点击进入时几乎零加载（模型资产有 7 天哈希缓存，二次访问秒开）
setTimeout(() => {
  import("@/views/voucher/gateway/List.vue");
  fetch(DEFAULT_MODEL_VALUE).catch(() => {});
}, 1500);

const route = useRoute();
const router = useRouter();

// 嵌入 dashboard 时隐藏头部选择
const embedded = computed(() => route.path === "/dashboard");
const currentPort = computed(() => (route.query.port as string) || "XSMG");

// ============ 顶部状态 ============
const congestion = ref<Record<string, number>>({ LOW: 0, MIDDLE: 0, HIGH: 0 });
const todayTotal = ref(0);
const inField = ref(0);

async function loadStatus() {
  try {
    const [c, f]: any[] = await Promise.all([
      http.get("/stat/portCongestionStatus"),
      http.get("/stat/carFlow")
    ]);
    const map = { LOW: 0, MIDDLE: 0, HIGH: 0 };
    (c || []).forEach((r: any) => {
      if (map[r.waringLevel] !== undefined) map[r.waringLevel]++;
    });
    congestion.value = map;
    todayTotal.value = (f || []).reduce((s: number, r: any) => s + (r.total || 0), 0);
    inField.value = Math.max(0, Math.round(todayTotal.value * 0.12));
  } catch (e) {
    /* ignore */
  }
}
usePolling(loadStatus, 30);

// ============ 滚动表 ============
const appointRows = ref<any[]>([]);
async function loadAppoint() {
  try {
    appointRows.value = (await http.get("/stat/carFlowAppoint")) as any;
  } catch (e) {
    /* ignore */
  }
}
usePolling(loadAppoint, 30);

function goGateway(code: string) {
  router.push({ path: "/voucher/gateway", query: { port: code } });
}
</script>

<style scoped lang="scss">
.vm-statusbar {
  flex-shrink: 0;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(90deg, rgba(0, 41, 79, 0.7), rgba(0, 136, 240, 0.15), rgba(0, 41, 79, 0.7));
  border: 1px solid rgba(0, 136, 240, 0.3);
  border-radius: 6px;
  padding: 0 16px;
  margin-bottom: 10px;
  .vs-left, .vs-right {
    display: flex;
    align-items: center;
    gap: 22px;
  }
  .vs-title {
    color: #35c6ff;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 2px;
  }
  .vs-item {
    color: rgba(207, 233, 255, 0.75);
    font-size: 13px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    b {
      color: #35c6ff;
      font-family: Consolas, monospace;
      font-size: 16px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
    }
    &.smooth .dot { background: #52c41a; box-shadow: 0 0 6px #52c41a; }
    &.slow .dot { background: #faad14; box-shadow: 0 0 6px #faad14; }
    &.jam .dot { background: #e5484d; box-shadow: 0 0 6px #e5484d; }
  }
}
.vm-main {
  height: calc(100% - 50px);
  display: flex;
  gap: 10px;
  .vm-col {
    width: 23.5%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    .vm-cell {
      flex: 1;
      min-height: 0;
    }
  }
  .vm-center {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    .vm-map {
      flex: 1.6;
      min-height: 0;
    }
    .vm-table {
      flex: 1;
      min-height: 0;
      .apt-table {
        height: 100%;
        display: flex;
        flex-direction: column;
        position: relative;
        .apt-head, .apt-row {
          display: grid;
          grid-template-columns: 1.6fr 1fr 0.9fr 1fr 0.8fr 0.8fr;
          padding: 0 8px;
          align-items: center;
          text-align: center;
        }
        .apt-head {
          color: #35c6ff;
          font-size: 12px;
          height: 28px;
          background: linear-gradient(90deg, rgba(0, 136, 240, 0.25), rgba(0, 136, 240, 0.08));
          border-radius: 4px;
          flex-shrink: 0;
        }
        .apt-scroll {
          flex: 1;
          overflow: hidden;
        }
        .apt-row {
          color: rgba(207, 233, 255, 0.85);
          font-size: 13px;
          height: 34px;
          border-bottom: 1px dashed rgba(0, 136, 240, 0.15);
          cursor: pointer;
          &:hover {
            background: linear-gradient(90deg, rgba(0, 136, 240, 0.2), transparent);
          }
          .ar-port {
            text-align: left;
            em {
              font-style: normal;
              color: rgba(207, 233, 255, 0.4);
              font-size: 11px;
              margin-left: 4px;
            }
          }
          .hl {
            color: #35c6ff;
            font-family: Consolas, monospace;
          }
        }
        .apt-tip {
          position: absolute;
          right: 4px;
          bottom: 2px;
          font-size: 10px;
          color: rgba(207, 233, 255, 0.3);
        }
      }
    }
  }
}
</style>
