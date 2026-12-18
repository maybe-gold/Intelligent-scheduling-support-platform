<template>
  <ScreenLayout title="口岸拥堵预警调度" :show-select="false">
    <div class="dp-body">
      <!-- 各口岸预报卡片 -->
      <div class="dp-cards">
        <div
          v-for="row in rows"
          :key="row.code"
          class="dp-card"
          :class="levelClass(row)"
          @click="selected = row"
        >
          <div class="dc-head">
            <span class="dc-name">{{ row.name }}</span>
            <a-tag :color="tagColor(row)">{{ levelText(row) }}</a-tag>
          </div>
          <div class="dc-ratio">
            <a-progress
              :percent="Math.min(100, Math.round(row.ratio * 100))"
              :stroke-color="barColor(row)"
              :stroke-width="8"
            />
          </div>
          <div class="dc-nums">
            <span>预报 <b>{{ dash(row.appoint) }}</b></span>
            <span>已放行 <b>{{ dash(row.passed) }}</b></span>
            <span>能力 <b>{{ dash(row.capacity) }}</b></span>
          </div>
        </div>
      </div>

      <!-- 调度策略 -->
      <div class="dp-strategy">
        <div class="dps-head">
          <span class="dps-title">调度策略</span>
          <span class="dps-sub">{{ selected ? `目标：${selected.name}` : "点击上方卡片选择目标口岸" }}</span>
        </div>
        <a-checkbox-group v-model:value="strategies" class="dps-group">
          <a-checkbox value="plan">口岸通关计划预报调度</a-checkbox>
          <a-checkbox value="sms">企业错峰报关短信提醒</a-checkbox>
          <a-checkbox value="video">跨部门视频调度会商</a-checkbox>
          <a-checkbox value="notice">通关优化建议下发</a-checkbox>
        </a-checkbox-group>
        <div class="dps-actions">
          <a-button type="primary" :disabled="!selected" :loading="sending" @click="sendDispatch">
            <send-outlined /> 执行调度
          </a-button>
          <a-button :disabled="!selected" @click="goSendReport">发送报告</a-button>
          <a-button :disabled="!selected" @click="quickNotice">一键通知</a-button>
        </div>
        <div class="dps-log" v-if="logs.length">
          <div class="dps-log-title">执行记录</div>
          <div v-for="(log, i) in logs" :key="i" class="dps-log-item">{{ log }}</div>
        </div>
      </div>
    </div>

    <a-modal v-model:visible="noticeVisible" title="一键通知" @ok="doNotice">
      <a-form layout="vertical">
        <a-form-item label="通知内容" required>
          <a-textarea v-model:value="noticeContent" :rows="4" :placeholder="defaultNotice" />
        </a-form-item>
      </a-form>
    </a-modal>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { SendOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import { dash } from "@/utils/format";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";

const router = useRouter();
const rows = ref<any[]>([]);
const selected = ref<any>(null);
const strategies = ref<string[]>(["plan", "sms"]);
const sending = ref(false);
const logs = ref<string[]>([]);
const noticeVisible = ref(false);
const noticeContent = ref("");

const defaultNotice = computed(() =>
  selected.value
    ? `${selected.value.name}口岸通关计划预报已达设计能力 ${Math.round(selected.value.ratio * 100)}%，建议相关企业错峰报关。`
    : ""
);

async function load() {
  try {
    const res: any = await http.get("/ieProcessRecord/monitorCongestion");
    rows.value = (res || []).map((r: any) => ({
      ...r,
      ratio: r.capacity ? r.appoint / r.capacity : 0
    }));
  } catch (e) { /* ignore */ }
}
usePolling(load, 30);

function levelClass(row: any) {
  if (row.ratio >= 0.85) return "jam";
  if (row.ratio >= 0.55) return "slow";
  return "smooth";
}
function levelText(row: any) {
  if (row.ratio >= 0.85) return "拥堵预警";
  if (row.ratio >= 0.55) return "缓慢通行";
  return "通行顺畅";
}
function tagColor(row: any) {
  if (row.ratio >= 0.85) return "red";
  if (row.ratio >= 0.55) return "orange";
  return "green";
}
function barColor(row: any) {
  if (row.ratio >= 0.85) return "#e5484d";
  if (row.ratio >= 0.55) return "#faad14";
  return "#52c41a";
}

async function sendDispatch() {
  if (!selected.value) return;
  sending.value = true;
  try {
    const names: Record<string, string> = {
      plan: "通关计划预报调度", sms: "错峰报关短信", video: "视频调度会商", notice: "优化建议下发"
    };
    for (const s of strategies.value) {
      await http.post("/dispatchRecord", {
        type: s === "sms" ? "SMS" : s === "video" ? "VIDEO" : "NOTICE",
        content: `【${names[s]}】${selected.value.name}口岸 预报/能力比 ${Math.round(selected.value.ratio * 100)}%，执行${names[s]}`
      });
      logs.value.unshift(`${new Date().toLocaleTimeString()} 执行【${names[s]}】→ ${selected.value.name}`);
    }
    if (!strategies.value.length) message.warning("请至少勾选一项调度策略");
    else message.success("调度指令已下发");
  } finally {
    sending.value = false;
  }
}

function goSendReport() {
  router.push({ path: "/voucher/sendReport", query: { port: selected.value?.code } });
}
function quickNotice() {
  noticeContent.value = defaultNotice.value;
  noticeVisible.value = true;
}
async function doNotice() {
  await http.post("/dispatchRecord", {
    type: "NOTICE",
    content: `【一键通知】${selected.value.name}口岸：${noticeContent.value || defaultNotice.value}`
  });
  logs.value.unshift(`${new Date().toLocaleTimeString()} 一键通知 → ${selected.value.name}`);
  message.success("通知已发送");
  noticeVisible.value = false;
}
</script>

<style scoped lang="scss">
.dp-body {
  height: 100%;
  display: flex;
  gap: 12px;
  .dp-cards {
    flex: 1.6;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-auto-rows: 150px;
    gap: 10px;
    align-content: start;
    .dp-card {
      background: linear-gradient(160deg, rgba(0, 41, 79, 0.55), rgba(0, 41, 79, 0.25));
      border: 1px solid rgba(0, 136, 240, 0.3);
      border-radius: 8px;
      padding: 12px;
      cursor: pointer;
      transition: all 0.2s;
      &:hover { transform: translateY(-2px); }
      &.selected, &:active { border-color: #35c6ff; }
      &.jam { border-color: rgba(229, 72, 77, 0.6); }
      &.slow { border-color: rgba(250, 173, 20, 0.5); }
      &.smooth { border-color: rgba(82, 196, 26, 0.4); }
      .dc-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
        .dc-name { color: #cfe9ff; font-size: 14px; font-weight: 600; }
      }
      .dc-nums {
        margin-top: 8px;
        display: flex;
        justify-content: space-between;
        color: rgba(207, 233, 255, 0.55);
        font-size: 12px;
        b { color: #35c6ff; font-family: Consolas, monospace; }
      }
    }
  }
  .dp-strategy {
    width: 340px;
    flex-shrink: 0;
    background: linear-gradient(160deg, rgba(0, 41, 79, 0.6), rgba(0, 41, 79, 0.3));
    border: 1px solid rgba(0, 136, 240, 0.3);
    border-radius: 8px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    .dps-head {
      margin-bottom: 12px;
      .dps-title { color: #cfe9ff; font-size: 15px; font-weight: 600; letter-spacing: 2px; }
      .dps-sub { display: block; margin-top: 4px; color: rgba(207,233,255,0.45); font-size: 12px; }
    }
    .dps-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 14px;
      :deep(.ant-checkbox-wrapper) { color: rgba(207, 233, 255, 0.8); }
    }
    .dps-actions {
      display: flex;
      gap: 8px;
    }
    .dps-log {
      flex: 1;
      margin-top: 14px;
      overflow-y: auto;
      min-height: 0;
      .dps-log-title { color: rgba(207,233,255,0.5); font-size: 12px; margin-bottom: 6px; }
      .dps-log-item {
        font-size: 11px;
        color: rgba(53, 198, 255, 0.75);
        padding: 4px 0;
        border-bottom: 1px dashed rgba(0, 136, 240, 0.15);
      }
    }
  }
}
</style>
