<template>
  <!-- 可拖拽 AI 机器人悬浮球：松手落点在窗口左右 20% 区域内自动吸附，
       露出一半图标并倾斜 30°（趴门看效果）；登录页不显示 -->
  <div
    v-if="!hidden"
    ref="botRef"
    class="ai-bot"
    :class="{
      'ai-bot-snap': snapped !== 'none',
      'ai-bot-snap-left': snapped === 'left',
      'ai-bot-snap-right': snapped === 'right',
      'ai-bot-drag': dragging,
    }"
    :style="{ left: pos.x + 'px', top: pos.y + 'px' }"
    :title="snapped !== 'none' ? '星枢 AI 助手（点击展开）' : '星枢 AI 助手（可拖拽，靠边吸附）'"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <span class="ab-ring"></span>
    <span class="ab-pulse"></span>
    <div class="ab-body">
      <robot-outlined />
    </div>
    <span class="ab-hello" v-if="waving">你好！</span>
  </div>

  <!-- AI 助手弹窗 -->
  <teleport to="body">
    <transition name="ai-fade">
      <div v-if="visible && !hidden" class="ai-mask" @click.self="close">
        <div class="ai-panel">
          <div class="ai-head">
            <div class="ai-head-avatar"><robot-outlined /></div>
            <div class="ai-head-txt">
              <b>星枢 AI 助手</b>
              <span>PORT AI ASSISTANT · SMART DISPATCH</span>
            </div>
            <span class="ai-head-close" @click="close">✕</span>
          </div>

          <div class="ai-body">
            <div class="ai-body-tip">选择分析任务，星枢 AI 为你解读口岸运行态势</div>
            <div class="ai-cards">
              <div
                v-for="c in cards"
                :key="c.title"
                class="ai-card"
                @click="onCard(c)"
              >
                <component :is="c.icon" class="ai-card-icon" />
                <div class="ai-card-txt">
                  <b>{{ c.title }}</b>
                  <span>{{ c.desc }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="ai-foot">
            <input
              v-model="draft"
              class="ai-input"
              type="text"
              placeholder="问我任何关于口岸运行的问题…"
              @keydown.enter="onSend"
            />
            <button class="ai-send" title="发送" @click="onSend">
              <send-outlined />
            </button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup lang="ts">
// 全局 AI 助手悬浮球：可拖拽换位；松手时贴近屏幕左右边缘自动吸附并露出
// 一半图标（趴门看）；点击弹出 AI 助手面板——口岸态势分析入口（功能开发中）
// + 大模型风格对话输入框。位置持久化到 localStorage。
import { message } from "ant-design-vue";
import {
  AlertOutlined,
  DashboardOutlined,
  RobotOutlined,
  ScheduleOutlined,
  SendOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons-vue";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";

const SIZE = 56; // 悬浮球直径
const STORE_KEY = "ai-assistant-pos";

const botRef = ref<HTMLElement>();
const pos = reactive({ x: window.innerWidth - SIZE - 24, y: window.innerHeight * 0.42 });
const snapped = ref<"none" | "left" | "right">("none");
const dragging = ref(false);
const visible = ref(false);
const waving = ref(false);
const draft = ref("");

// 登录页不显示 AI 助手
const route = useRoute();
const hidden = computed(() => route.path.toLowerCase().includes("login"));

const dragState = {
  moved: false,
  startX: 0,
  startY: 0,
  origX: 0,
  origY: 0,
};

function clampY(y: number): number {
  return Math.max(8, Math.min(window.innerHeight - SIZE - 8, y));
}

function clampX(x: number): number {
  return Math.max(8, Math.min(window.innerWidth - SIZE - 8, x));
}

function onDown(e: PointerEvent) {
  dragging.value = true;
  dragState.moved = false;
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.origX = pos.x;
  dragState.origY = pos.y;
  botRef.value?.setPointerCapture(e.pointerId);
}

function onMove(e: PointerEvent) {
  if (!dragging.value) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;
  if (!dragState.moved) return;
  snapped.value = "none";
  pos.x = clampX(dragState.origX + dx);
  pos.y = clampY(dragState.origY + dy);
}

function onUp(e: PointerEvent) {
  if (!dragging.value) return;
  dragging.value = false;
  try {
    botRef.value?.releasePointerCapture(e.pointerId);
  } catch {
    /* 已释放 */
  }
  if (!dragState.moved) {
    open(); // 原地松手 = 点击
    return;
  }
  // 边缘吸附：落点在窗口左右 20% 区域内 → 吸附到该侧并露出一半（趴门看）
  const trigger = window.innerWidth * 0.2;
  if (pos.x <= trigger) {
    snapped.value = "left";
    pos.x = -SIZE / 2;
  } else if (pos.x >= window.innerWidth - trigger) {
    snapped.value = "right";
    pos.x = window.innerWidth - SIZE / 2;
  }
  pos.y = clampY(pos.y);
  save();
}

function save() {
  try {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ x: pos.x, y: pos.y, snap: snapped.value }),
    );
  } catch {
    /* 存储不可用时忽略 */
  }
}

function restore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (typeof s.x === "number") pos.x = clampX(s.x);
    if (typeof s.y === "number") pos.y = clampY(s.y);
    if (s.snap === "left" || s.snap === "right") {
      snapped.value = s.snap;
      pos.x = s.snap === "left" ? -SIZE / 2 : window.innerWidth - SIZE / 2;
    }
  } catch {
    /* 损坏数据忽略 */
  }
}

// —— 弹窗 ——
const cards = [
  {
    icon: ScheduleOutlined,
    title: "通关时效分析",
    desc: "各环节平均时长 · 瓶颈识别",
  },
  {
    icon: DashboardOutlined,
    title: "车流态势预测",
    desc: "未来 2 小时车流预估",
  },
  {
    icon: AlertOutlined,
    title: "设备健康体检",
    desc: "故障分布 · 风险设备定位",
  },
  {
    icon: ThunderboltOutlined,
    title: "预警态势汇总",
    desc: "红黄预警分级与处置建议",
  },
];

function open() {
  visible.value = true;
  waving.value = true;
  setTimeout(() => (waving.value = false), 1800);
}

function close() {
  visible.value = false;
}

function onCard(c: { title: string }) {
  message.info(`「${c.title}」分析功能开发中，敬请期待`);
}

function onSend() {
  if (!draft.value.trim()) return;
  draft.value = "";
  message.info("AI 对话功能开发中，敬请期待");
}

function onEsc(e: KeyboardEvent) {
  if (e.key === "Escape") close();
}

onMounted(() => {
  restore();
  window.addEventListener("keydown", onEsc);
});
onBeforeUnmount(() => window.removeEventListener("keydown", onEsc));
</script>

<style scoped lang="scss">
// ============ 悬浮球 ============
.ai-bot {
  position: fixed;
  z-index: 2600;
  width: 56px;
  height: 56px;
  cursor: grab;
  touch-action: none; // 拖拽时禁掉触摸滚动
  user-select: none;
  transition: transform 0.25s ease;
  animation: ai-bob 3.2s ease-in-out infinite;
  &.ai-bot-drag {
    cursor: grabbing;
    animation: none;
    .ab-body {
      transform: scale(1.08);
    }
  }
  .ab-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: linear-gradient(160deg, #0a2f4f, #062038);
    border: 1.5px solid rgba(53, 198, 255, 0.7);
    box-shadow:
      0 0 14px rgba(53, 198, 255, 0.5),
      inset 0 0 10px rgba(53, 198, 255, 0.25);
  }
  .ab-pulse {
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    border: 1px solid rgba(53, 198, 255, 0.55);
    animation: ai-pulse 2.2s ease-out infinite;
    pointer-events: none;
  }
  .ab-body {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 27px;
    color: #d5f2ff;
    text-shadow: 0 0 10px rgba(53, 198, 255, 0.8);
    transition: transform 0.15s;
    :deep(.anticon) {
      filter: drop-shadow(0 0 6px rgba(53, 198, 255, 0.9));
    }
  }
  // 吸附态：露出一半，加一道"门缝"光效，强化趴门看的感觉；
  // 并按左右倾斜 30°（左缘吸附向右倾、右缘吸附向左倾），像探进半个身子
  &.ai-bot-snap {
    animation: none;
    .ab-ring {
      border-color: rgba(53, 198, 255, 0.95);
      box-shadow:
        0 0 18px rgba(53, 198, 255, 0.75),
        inset 0 0 12px rgba(53, 198, 255, 0.4);
    }
    .ab-body :deep(.anticon) {
      animation: ai-peek 2.8s ease-in-out infinite;
    }
  }
  &.ai-bot-snap-left {
    transform: rotate(30deg);
  }
  &.ai-bot-snap-right {
    transform: rotate(-30deg);
  }
  .ab-hello {
    position: absolute;
    top: -26px;
    right: 0;
    padding: 2px 8px;
    font-size: 11px;
    color: #04121c;
    white-space: nowrap;
    background: #35c6ff;
    border-radius: 10px 10px 2px 10px;
    animation: ai-fade-up 0.4s ease;
  }
}

// ============ 弹窗 ============
.ai-mask {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(2, 10, 20, 0.55);
  backdrop-filter: blur(6px);
}
.ai-panel {
  width: 420px;
  max-width: calc(100vw - 32px);
  border-radius: 14px;
  overflow: hidden;
  color: #cfe9ff;
  background:
    radial-gradient(420px 200px at 85% -10%, rgba(53, 198, 255, 0.16), transparent),
    linear-gradient(165deg, #0a2f4f 0%, #061a30 60%, #04101f 100%);
  border: 1px solid rgba(53, 198, 255, 0.45);
  box-shadow:
    0 18px 60px rgba(0, 8, 20, 0.7),
    0 0 0 1px rgba(53, 198, 255, 0.12),
    inset 0 0 30px rgba(53, 198, 255, 0.06);
  animation: ai-rise 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  .ai-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    border-bottom: 1px solid rgba(53, 198, 255, 0.25);
    background: linear-gradient(180deg, rgba(53, 198, 255, 0.1), transparent);
    .ai-head-avatar {
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      color: #d5f2ff;
      border-radius: 50%;
      background: linear-gradient(160deg, #0a3d66, #062038);
      border: 1.5px solid rgba(53, 198, 255, 0.8);
      box-shadow: 0 0 12px rgba(53, 198, 255, 0.6);
    }
    .ai-head-txt {
      flex: 1;
      min-width: 0;
      b {
        display: block;
        font-size: 15px;
        letter-spacing: 2px;
        color: #fff;
      }
      span {
        font-size: 10px;
        letter-spacing: 1px;
        color: rgba(127, 214, 255, 0.6);
        font-family: Consolas, monospace;
      }
    }
    .ai-head-close {
      cursor: pointer;
      font-size: 14px;
      color: rgba(207, 233, 255, 0.6);
      padding: 4px 8px;
      border-radius: 6px;
      transition: all 0.15s;
      &:hover {
        color: #fff;
        background: rgba(53, 198, 255, 0.15);
      }
    }
  }
  .ai-body {
    padding: 14px 16px 6px;
    .ai-body-tip {
      font-size: 12px;
      color: rgba(159, 212, 255, 0.6);
      margin-bottom: 10px;
    }
    .ai-cards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      .ai-card {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        cursor: pointer;
        border-radius: 10px;
        border: 1px solid rgba(53, 198, 255, 0.3);
        background: rgba(53, 198, 255, 0.06);
        transition: all 0.18s;
        &:hover {
          transform: translateY(-2px);
          border-color: rgba(53, 198, 255, 0.85);
          background: rgba(53, 198, 255, 0.14);
          box-shadow: 0 6px 18px rgba(0, 30, 60, 0.55);
          .ai-card-icon {
            color: #ffd04b;
          }
        }
        .ai-card-icon {
          font-size: 22px;
          color: #35c6ff;
          flex-shrink: 0;
          transition: color 0.18s;
        }
        .ai-card-txt {
          min-width: 0;
          b {
            display: block;
            font-size: 13px;
            color: #eaf6ff;
          }
          span {
            display: block;
            font-size: 11px;
            color: rgba(159, 212, 255, 0.55);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      }
    }
  }
  .ai-foot {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px 16px;
    .ai-input {
      flex: 1;
      min-width: 0;
      height: 40px;
      padding: 0 16px;
      font-size: 13px;
      color: #eaf6ff;
      outline: none;
      border-radius: 20px;
      background: rgba(6, 32, 56, 0.85);
      border: 1px solid rgba(53, 198, 255, 0.4);
      transition: border-color 0.15s, box-shadow 0.15s;
      &::placeholder {
        color: rgba(159, 212, 255, 0.4);
      }
      &:focus {
        border-color: #35c6ff;
        box-shadow: 0 0 0 3px rgba(53, 198, 255, 0.15);
      }
    }
    .ai-send {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      cursor: pointer;
      font-size: 16px;
      color: #04121c;
      border: none;
      border-radius: 50%;
      background: linear-gradient(160deg, #35c6ff, #0088f0);
      box-shadow: 0 0 12px rgba(53, 198, 255, 0.55);
      transition: all 0.15s;
      &:hover {
        transform: scale(1.06);
        box-shadow: 0 0 18px rgba(53, 198, 255, 0.8);
      }
      &:active {
        transform: scale(0.96);
      }
    }
  }
}

// ============ 动画 ============
@keyframes ai-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}
@keyframes ai-pulse {
  0% {
    transform: scale(1);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.55);
    opacity: 0;
  }
}
@keyframes ai-peek {
  0%,
  100% {
    transform: translateX(0);
  }
  50% {
    transform: translateX(-4px);
  }
}
@keyframes ai-fade-up {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes ai-rise {
  from {
    opacity: 0;
    transform: translateY(18px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.ai-fade-enter-active,
.ai-fade-leave-active {
  transition: opacity 0.2s ease;
}
.ai-fade-enter-from,
.ai-fade-leave-to {
  opacity: 0;
}
</style>

<style lang="scss">
// AI 助手弹窗（z-index 3000）之上必须仍能看到全局 message 提示
// （antd message 默认 z-index 1010 为内联样式，需 !important 覆盖）
.ant-message {
  z-index: 3100 !important;
}
</style>
