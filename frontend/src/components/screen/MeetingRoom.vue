<template>
  <div class="meeting-room">
    <!-- 顶部信息 -->
    <div class="mr-head">
      <div class="mr-room">会议室：{{ room }}</div>
      <div class="mr-topic">{{ topic }}</div>
      <div class="mr-timer"><clock-circle-outlined /> {{ durationText }}</div>
    </div>

    <!-- 参会人宫格 -->
    <div class="mr-grid">
      <div v-for="(p, i) in participants" :key="p.name" class="mr-cell" :class="{ speaking: p.speaking, me: i === 0 }">
        <div class="mc-avatar" :style="{ background: p.color }">{{ p.name.slice(0, 1) }}</div>
        <div class="mc-name">{{ p.name }}<span v-if="i === 0">（我）</span></div>
        <div class="mc-voice" v-if="p.speaking">
          <i v-for="n in 4" :key="n" :style="{ animationDelay: n * 0.12 + 's' }"></i>
        </div>
        <div class="mc-mic" :class="{ muted: p.muted }">
          <audio-muted-outlined v-if="p.muted" />
          <audio-outlined v-else />
        </div>
      </div>
    </div>

    <!-- 聊天 -->
    <div class="mr-chat">
      <div class="mr-messages" ref="msgBox">
        <div v-for="(m, i) in messages" :key="i" class="mr-msg" :class="{ me: m.me }">
          <span class="mm-from">{{ m.from }}</span>
          <span class="mm-text">{{ m.text }}</span>
        </div>
      </div>
      <div class="mr-input">
        <a-input v-model:value="draft" placeholder="发送消息…" @pressEnter="send" />
        <a-button type="primary" size="small" @click="send">发送</a-button>
      </div>
    </div>

    <!-- 控制条 -->
    <div class="mr-controls">
      <a-button :type="micOn ? 'primary' : 'default'" shape="circle" @click="micOn = !micOn">
        <template #icon><audio-muted-outlined v-if="!micOn" /><audio-outlined v-else /></template>
      </a-button>
      <a-button :type="camOn ? 'primary' : 'default'" shape="circle" @click="camOn = !camOn">
        <template #icon><video-camera-outlined /></template>
      </a-button>
      <a-button shape="circle" @click="shareOn = !shareOn" title="共享屏幕">
        <template #icon><desktop-outlined /></template>
      </a-button>
      <a-button danger shape="circle" @click="hangup">
        <template #icon><phone-outlined :rotate="135" /></template>
      </a-button>
      <span class="mr-tip">模拟会议 · 麦克风{{ micOn ? "开" : "关" }} · 摄像头{{ camOn ? "开" : "关" }}{{ shareOn ? " · 共享中" : "" }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  AudioMutedOutlined,
  AudioOutlined,
  ClockCircleOutlined,
  DesktopOutlined,
  PhoneOutlined,
  VideoCameraOutlined
} from "@ant-design/icons-vue";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  room?: string;
  topic?: string;
}>();

const room = ref(props.room || "SPD-" + Math.random().toString(36).slice(2, 8).toUpperCase());
const topic = ref(props.topic || "口岸通关日常调度会商");
const seconds = ref(0);
const micOn = ref(true);
const camOn = ref(true);
const shareOn = ref(false);
const draft = ref("");
const messages = ref<any[]>([
  { from: "系统", text: `会议 ${room.value} 已创建（模拟）`, me: false },
  { from: "系统", text: "参会人陆续加入…", me: false }
]);
const msgBox = ref<HTMLElement>();

const COLORS = ["#0088f0", "#52a1f3", "#722ed1", "#13c2c2", "#faad14", "#e5484d"];
const NAMES = ["陈调度", "林预警", "赵装备", "王值班", "刘协调"];
const participants = ref(
  NAMES.map((n, i) => ({
    name: n,
    color: COLORS[i % COLORS.length],
    muted: i === 4,
    speaking: false
  }))
);

let timer: any = null;
let voiceTimer: any = null;

const durationText = computed(() => {
  const m = String(Math.floor(seconds.value / 60)).padStart(2, "0");
  const s = String(seconds.value % 60).padStart(2, "0");
  return `${m}:${s}`;
});

// 随机"谁在说话"
voiceTimer = setInterval(() => {
  participants.value.forEach((p) => {
    p.speaking = !p.muted && Math.random() < 0.25;
  });
}, 1800);

// 随机发言
timer = setInterval(() => {
  if (Math.random() < 0.4) {
    const p = participants.value[Math.floor(Math.random() * participants.value.length)];
    const lines = ["星门港当前通行正常。", "建议青崖港启动错峰方案。", "设备巡检已完成一轮。", "预警信息已同步相关单位。", "同意，按预案执行。"];
    messages.value.push({ from: p.name, text: lines[Math.floor(Math.random() * lines.length)], me: false });
    scrollBottom();
  }
}, 5000);

function send() {
  if (!draft.value.trim()) return;
  messages.value.push({ from: "我", text: draft.value, me: true });
  draft.value = "";
  scrollBottom();
  // 回声机器人
  setTimeout(() => {
    messages.value.push({ from: "陈调度", text: "收到，马上落实。", me: false });
    scrollBottom();
  }, 1200);
}

function scrollBottom() {
  setTimeout(() => {
    if (msgBox.value) msgBox.value.scrollTop = msgBox.value.scrollHeight;
  }, 50);
}

function hangup() {
  messages.value.push({ from: "系统", text: "会议已结束（模拟）", me: false });
}

onMounted(() => {
  timer !== null && null;
  seconds.value = 0;
  const t = setInterval(() => seconds.value++, 1000);
  (window as any).__mrTimer && clearInterval((window as any).__mrTimer);
  (window as any).__mrTimer = t;
});
onBeforeUnmount(() => {
  clearInterval(voiceTimer);
  (window as any).__mrTimer && clearInterval((window as any).__mrTimer);
});
</script>

<style scoped lang="scss">
.meeting-room {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #16283c;
  border-radius: 6px;
  padding: 14px;
  gap: 12px;
  .mr-head {
    display: flex;
    align-items: center;
    gap: 18px;
    color: #cfe9ff;
    .mr-room { font-size: 13px; color: rgba(207,233,255,0.6); font-family: Consolas, monospace; }
    .mr-topic { font-size: 15px; font-weight: 600; }
    .mr-timer { margin-left: auto; color: #35c6ff; font-family: Consolas, monospace; }
  }
  .mr-grid {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-auto-rows: 1fr;
    gap: 10px;
    .mr-cell {
      position: relative;
      background: #091f29;
      border: 1px solid rgba(0, 136, 240, 0.25);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      &.speaking { border-color: #52c41a; box-shadow: 0 0 12px rgba(82, 196, 26, 0.3); }
      &.me { border-color: rgba(0, 136, 240, 0.6); }
      .mc-avatar {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        font-size: 20px;
        font-weight: 700;
      }
      .mc-name { color: rgba(207, 233, 255, 0.85); font-size: 12px; }
      .mc-voice {
        display: flex;
        gap: 2px;
        align-items: flex-end;
        height: 14px;
        i {
          width: 3px;
          background: #52c41a;
          border-radius: 2px;
          animation: vwave 0.7s infinite alternate;
          height: 6px;
        }
        i:nth-child(2) { height: 12px; }
        i:nth-child(3) { height: 8px; }
        i:nth-child(4) { height: 13px; }
      }
      .mc-mic {
        position: absolute;
        right: 8px;
        bottom: 8px;
        color: #52c41a;
        &.muted { color: #e5484d; }
      }
    }
  }
  .mr-chat {
    height: 150px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: #091f29;
    border-radius: 8px;
    overflow: hidden;
    .mr-messages {
      flex: 1;
      overflow-y: auto;
      padding: 8px 12px;
      .mr-msg {
        font-size: 12px;
        margin-bottom: 4px;
        .mm-from { color: #35c6ff; margin-right: 8px; }
        .mm-text { color: rgba(207, 233, 255, 0.85); }
        &.me .mm-from { color: #ffd04b; }
      }
    }
    .mr-input {
      display: flex;
      gap: 8px;
      padding: 8px;
    }
  }
  .mr-controls {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    justify-content: center;
    .mr-tip { color: rgba(207, 233, 255, 0.4); font-size: 11px; margin-left: 12px; }
  }
}
@keyframes vwave {
  from { transform: scaleY(0.5); }
  to { transform: scaleY(1.4); }
}
</style>
