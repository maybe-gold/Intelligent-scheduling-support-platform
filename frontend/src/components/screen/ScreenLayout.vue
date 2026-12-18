<template>
  <div class="screen-layout">
    <!-- 顶部横幅 -->
    <div class="sl-header">
      <div class="sl-h-left">
        <div v-if="!hideBack" class="sl-back" @click="goBack">
          <left-outlined /> 返回
        </div>
        <slot name="headLeft"></slot>
      </div>
      <div class="sl-h-title" @dblclick="toggleFullscreen">
        <span class="sl-title-text">{{ title }}</span>
        <div class="sl-title-line"></div>
      </div>
      <div class="sl-h-right">
        <slot name="headRight">
          <a-select
            v-if="showSelect"
            v-model:value="currentPort"
            class="sl-port-select"
            :options="portOptions"
            :bordered="false"
            size="small"
            placeholder="选择口岸"
            @change="onPortChange"
          />
          <div class="sl-clock">
            <div class="sl-time">{{ timeText }}</div>
            <div class="sl-date">{{ dateText }} {{ weekText }} {{ weather }}</div>
          </div>
          <div class="sl-fullscreen" @click="toggleFullscreen" :title="isFull ? '退出全屏' : '进入全屏'">
            <fullscreen-exit-outlined v-if="isFull" />
            <fullscreen-outlined v-else />
          </div>
        </slot>
      </div>
    </div>

    <!-- 内容 -->
    <div class="sl-body">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
// 大屏外壳：替代原 BsHead/BigScreenHeader（1920×950 等比 + 自动全屏 + 时钟天气）
import {
  FullscreenExitOutlined,
  FullscreenOutlined,
  LeftOutlined
} from "@ant-design/icons-vue";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import http from "@/utils/http";

defineProps<{
  title: string;
  hideBack?: boolean;
  showSelect?: boolean;
}>();

const router = useRouter();
const route = useRoute();

const timeText = ref("");
const dateText = ref("");
const weekText = ref("");
const weather = ref("");
const isFull = ref(false);
const currentPort = ref("XSMG");
const portOptions = ref<any[]>([]);

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

let clockTimer: any = null;
function tick() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  timeText.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  dateText.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  weekText.value = WEEK[d.getDay()];
}

function onFullscreenChange() {
  isFull.value = !!document.fullscreenElement;
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (e) {
    /* 浏览器拒绝（非用户手势）时静默 */
  }
}

function goBack() {
  if (window.history.length > 1) router.back();
  else router.push("/dashboard");
}

function onPortChange(v: string) {
  router.replace({ path: route.path, query: { ...route.query, port: v } });
}

onMounted(async () => {
  tick();
  clockTimer = setInterval(tick, 1000);
  document.addEventListener("fullscreenchange", onFullscreenChange);
  // 口岸下拉
  try {
    const ports: any = await http.get("/port/listByType", { params: { portType: "" } });
    portOptions.value = (ports || []).map((p: any) => ({ label: p.portName, value: p.portNo }));
  } catch (e) {
    /* ignore */
  }
  // 天气（后端演示假数据）
  try {
    const w: any = await http.get(`/weather/${currentPort.value}`);
    weather.value = w?.text || "";
  } catch (e) {
    /* ignore */
  }
});

onBeforeUnmount(() => {
  clearInterval(clockTimer);
  document.removeEventListener("fullscreenchange", onFullscreenChange);
});
</script>

<style scoped lang="scss">
.screen-layout {
  width: 100vw;
  height: 100vh;
  background:
    radial-gradient(1400px 500px at 50% 0%, rgba(0, 60, 120, 0.35), transparent 70%),
    #091f29;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
// 嵌入 dashboard 时
:global(.embed-mode).screen-layout,
.screen-layout.embed-mode {
  width: 100%;
  height: 100%;
}
.sl-header {
  height: 64px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background: linear-gradient(180deg, #00294f 0%, rgba(0, 41, 79, 0.35) 100%);
  border-bottom: 1px solid rgba(0, 136, 240, 0.35);
  position: relative;
  .sl-h-left {
    width: 320px;
    display: flex;
    align-items: center;
    .sl-back {
      color: #cfe9ff;
      cursor: pointer;
      font-size: 14px;
      padding: 4px 12px;
      border: 1px solid rgba(0, 136, 240, 0.5);
      border-radius: 4px;
      background: rgba(0, 136, 240, 0.12);
      &:hover { background: rgba(0, 136, 240, 0.3); }
    }
  }
  .sl-h-title {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    text-align: center;
    .sl-title-text {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 6px;
      background: linear-gradient(180deg, #ffffff 30%, #6fc2ff);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      text-shadow: 0 0 24px rgba(53, 198, 255, 0.35);
    }
    .sl-title-line {
      height: 2px;
      margin-top: 2px;
      background: linear-gradient(90deg, transparent, rgba(53, 198, 255, 0.8), transparent);
    }
  }
  .sl-h-right {
    width: 320px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 14px;
    .sl-port-select {
      min-width: 110px;
      :deep(.ant-select-selection-item) { color: #cfe9ff; }
      :deep(.ant-select-arrow) { color: #6fc2ff; }
    }
    .sl-clock {
      text-align: right;
      .sl-time {
        color: #35c6ff;
        font-size: 20px;
        font-weight: 700;
        font-family: Consolas, monospace;
        line-height: 1;
      }
      .sl-date {
        color: rgba(207, 233, 255, 0.6);
        font-size: 11px;
        margin-top: 2px;
      }
    }
    .sl-fullscreen {
      color: #cfe9ff;
      cursor: pointer;
      font-size: 16px;
      padding: 4px;
      border: 1px solid rgba(0, 136, 240, 0.5);
      border-radius: 4px;
      &:hover { color: #35c6ff; }
    }
  }
}
.sl-body {
  flex: 1;
  min-height: 0;
  padding: 10px 14px 14px;
  display: flex;
  flex-direction: column;
}
</style>
