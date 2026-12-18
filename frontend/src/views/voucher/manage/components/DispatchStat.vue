<template>
  <PanelBox title="口岸调度情况">
    <div class="ds-box">
      <a-radio-group v-model:value="range" size="small" class="ds-range" button-style="solid">
        <a-radio-button value="day">当日</a-radio-button>
        <a-radio-button value="month">本月</a-radio-button>
        <a-radio-button value="year">本年</a-radio-button>
      </a-radio-group>
      <div class="ds-grid">
        <div class="ds-item" v-for="item in items" :key="item.type" :style="{ borderColor: item.color + '55' }">
          <div class="di-icon" :style="{ background: item.color + '22', color: item.color }">
            <component :is="item.icon" />
          </div>
          <div class="di-info">
            <div class="di-num"><CountUp :end="counts[item.type] ?? 0" /></div>
            <div class="di-label">{{ item.label }}</div>
          </div>
        </div>
      </div>
    </div>
  </PanelBox>
</template>

<script setup lang="ts">
import {
  BellOutlined,
  MailOutlined,
  NotificationOutlined,
  VideoCameraOutlined
} from "@ant-design/icons-vue";
import { computed, reactive, ref, watch } from "vue";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import CountUp from "@/components/common/CountUpWrapper.vue";
import PanelBox from "./PanelBox.vue";

const range = ref("day");
const counts = reactive<Record<string, number>>({ NOTICE: 0, SMS: 0, VIDEO: 0, WARN: 0 });

const items = computed(() => [
  { type: "NOTICE", label: "通知建议", icon: NotificationOutlined, color: "#35c6ff" },
  { type: "SMS", label: "短信提醒", icon: MailOutlined, color: "#52a1f3" },
  { type: "VIDEO", label: "视频调度", icon: VideoCameraOutlined, color: "#ffd04b" },
  { type: "WARN", label: "预警通知", icon: BellOutlined, color: "#ff7b81" }
]);

async function load() {
  try {
    const res: any = await http.get("/stat/dispatchMsg", { params: { range: range.value } });
    Object.assign(counts, res || {});
  } catch (e) {
    /* ignore */
  }
}

watch(range, () => load());
usePolling(load, 30);
</script>

<style scoped lang="scss">
.ds-box {
  height: 100%;
  display: flex;
  flex-direction: column;
  .ds-range {
    align-self: flex-end;
    margin-bottom: 6px;
    :deep(.ant-radio-button-wrapper) {
      background: transparent;
      border-color: rgba(0, 136, 240, 0.4);
      color: #cfe9ff;
      font-size: 11px;
      line-height: 22px;
      height: 22px;
      &:before { background: transparent; }
      &.ant-radio-button-wrapper-checked {
        background: rgba(0, 136, 240, 0.35);
        border-color: #0088f0;
      }
    }
  }
  .ds-grid {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    .ds-item {
      display: flex;
      align-items: center;
      gap: 10px;
      background: linear-gradient(90deg, rgba(0, 136, 240, 0.1), transparent);
      border: 1px solid;
      border-radius: 6px;
      padding: 6px 10px;
      .di-icon {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        flex-shrink: 0;
      }
      .di-num {
        color: #fff;
        font-size: 20px;
        font-weight: 700;
        font-family: Consolas, monospace;
        line-height: 1.1;
      }
      .di-label {
        color: rgba(207, 233, 255, 0.55);
        font-size: 11px;
      }
    }
  }
}
</style>
