<template>
  <PanelBox title="主口岸车辆异常情况" :show-more="true" more-text="明细" @more="showDetail">
    <div class="wb-box">
      <div class="wb-port">{{ portName }} · 排队等待超时</div>
      <div class="wb-cards">
        <div class="wb-card" v-for="c in cards" :key="c.level" :class="c.level">
          <div class="wc-num"><CountUp :end="counts[c.key] ?? 0" /></div>
          <div class="wc-label">{{ c.label }}</div>
        </div>
      </div>
      <div class="wb-formula" v-permission-tip="'ABNORMAL_OF_VEHICLES_AT_THE_FRIENDSHIP_PASS'">
        <info-circle-outlined /> 指标口径：申报经星门港口岸出境的车辆，在监管场所外排队等待时间异常的车辆（排队等待超24小时，货场至卡二/卡三路段）
      </div>
    </div>
    <IndicatorModal
      ref="detailRef"
      title="车辆异常明细（近30天）"
      detail-url="/details/portWarning"
      metric-name="主口岸车辆异常情况"
      formula="出境车辆排队等待超24/48/72小时的车辆数三档统计（货场至卡二/卡三路段）"
      :columns="detailColumns"
      :fixed-params="{ port }"
    />
  </PanelBox>
</template>

<script setup lang="ts">
import { InfoCircleOutlined } from "@ant-design/icons-vue";
import { computed, ref } from "vue";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import CountUp from "@/components/common/CountUpWrapper.vue";
import PanelBox from "./PanelBox.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";

const props = defineProps<{ port?: string }>();

const port = computed(() => props.port || "XSMG");
const PORT_NAMES: Record<string, string> = {
  XSMG: "星门港", XSWC: "望川港", XSQY: "青崖港", XSBL: "白鹿港",
  XSYG: "雁归港", XSXY: "临渊港", XSTQ: "铁泉港", XSSZ: "沙洲港"
};
const portName = computed(() => PORT_NAMES[port.value] || port.value);

const counts = ref<Record<string, number>>({ over24Hours: 0, over48Hours: 0, over72Hours: 0 });
const detailRef = ref<any>(null);

const cards = [
  { key: "over24Hours", label: "超24小时", level: "lv1" },
  { key: "over48Hours", label: "超48小时", level: "lv2" },
  { key: "over72Hours", label: "超72小时", level: "lv3" }
];

async function load() {
  try {
    const res: any = await http.get("/stat/portWarning", { params: { port: port.value } });
    counts.value = res || counts.value;
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

const detailColumns = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 90 },
  { title: "申报时间", dataIndex: "申报时间", key: "申报时间", width: 150 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间", width: 150 },
  { title: "超时档(小时)", dataIndex: "超时档", key: "超时档", width: 100 },
  { title: "等待天数", dataIndex: "等待天数", key: "等待天数", width: 90 }
];

function showDetail() {
  detailRef.value?.open();
}
</script>

<style scoped lang="scss">
.wb-box {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  .wb-port {
    color: rgba(207, 233, 255, 0.7);
    font-size: 13px;
    letter-spacing: 1px;
  }
  .wb-cards {
    display: flex;
    gap: 10px;
    .wb-card {
      flex: 1;
      border-radius: 6px;
      padding: 10px 0;
      text-align: center;
      &.lv1 {
        background: linear-gradient(160deg, rgba(250, 173, 20, 0.2), rgba(250, 173, 20, 0.05));
        border: 1px solid rgba(250, 173, 20, 0.5);
        .wc-num { color: #ffd04b; }
      }
      &.lv2 {
        background: linear-gradient(160deg, rgba(255, 120, 117, 0.2), rgba(255, 120, 117, 0.05));
        border: 1px solid rgba(255, 120, 117, 0.5);
        .wc-num { color: #ff9d98; }
      }
      &.lv3 {
        background: linear-gradient(160deg, rgba(229, 72, 77, 0.3), rgba(229, 72, 77, 0.08));
        border: 1px solid rgba(229, 72, 77, 0.65);
        animation: pulse 2s infinite;
        .wc-num { color: #ff7b81; }
      }
      .wc-num {
        font-size: 28px;
        font-weight: 700;
        font-family: Consolas, monospace;
        line-height: 1.2;
      }
      .wc-label {
        color: rgba(207, 233, 255, 0.6);
        font-size: 11px;
        margin-top: 2px;
      }
    }
  }
  .wb-formula {
    font-size: 11px;
    color: rgba(207, 233, 255, 0.4);
    line-height: 1.6;
    background: rgba(0, 41, 79, 0.4);
    border-radius: 4px;
    padding: 6px 8px;
  }
}
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 rgba(229, 72, 77, 0); }
  50% { box-shadow: 0 0 14px rgba(229, 72, 77, 0.4); }
}
</style>
