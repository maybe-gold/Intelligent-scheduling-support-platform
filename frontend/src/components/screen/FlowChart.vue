<template>
  <div class="flow-chart">
    <div v-for="(step, i) in steps" :key="step.key" class="fc-item">
      <div class="fc-node" :class="{ hot: i === hotIndex }">
        <div class="fc-name">{{ step.name }}</div>
        <div class="fc-minutes">{{ step.minutes }}<span>分</span></div>
      </div>
      <div v-if="i < steps.length - 1" class="fc-arrow">
        <div class="fc-line"></div>
        <span class="fc-head">▶</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 通关环节流程图：节点 + 耗时 + 动画箭头
import { computed } from "vue";

const props = defineProps<{
  steps: Array<{ key: string; name: string; minutes: number }>;
}>();

const hotIndex = computed(() => {
  // 最耗时环节高亮
  let idx = 0;
  let max = 0;
  props.steps.forEach((s, i) => {
    if (s.minutes > max) { max = s.minutes; idx = i; }
  });
  return idx;
});
</script>

<style scoped lang="scss">
.flow-chart {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px;
  .fc-item {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }
  .fc-node {
    flex-shrink: 0;
    width: 88px;
    text-align: center;
    padding: 8px 0;
    border-radius: 8px;
    background: linear-gradient(160deg, rgba(0, 136, 240, 0.3), rgba(0, 136, 240, 0.08));
    border: 1px solid rgba(0, 136, 240, 0.5);
    .fc-name {
      color: #cfe9ff;
      font-size: 12px;
      margin-bottom: 3px;
    }
    .fc-minutes {
      color: #35c6ff;
      font-size: 20px;
      font-weight: 700;
      font-family: Consolas, monospace;
      span { font-size: 11px; color: rgba(207,233,255,0.5); margin-left: 2px; }
    }
    &.hot {
      border-color: #ffd04b;
      background: linear-gradient(160deg, rgba(250, 173, 20, 0.3), rgba(250, 173, 20, 0.08));
      .fc-minutes { color: #ffd04b; }
      animation: glow 2s infinite;
    }
  }
  .fc-arrow {
    flex: 1;
    position: relative;
    height: 2px;
    margin: 0 2px;
    min-width: 14px;
    .fc-line {
      height: 2px;
      background: linear-gradient(90deg, rgba(53, 198, 255, 0.15), rgba(53, 198, 255, 0.7), rgba(53, 198, 255, 0.15));
      background-size: 200% 100%;
      animation: flow 1.5s linear infinite;
    }
    .fc-head {
      position: absolute;
      right: -2px;
      top: -7px;
      color: rgba(53, 198, 255, 0.7);
      font-size: 8px;
    }
  }
}
@keyframes flow {
  0% { background-position: 0 0; }
  100% { background-position: -200% 0; }
}
@keyframes glow {
  0%, 100% { box-shadow: 0 0 0 rgba(255, 208, 75, 0); }
  50% { box-shadow: 0 0 14px rgba(255, 208, 75, 0.45); }
}
</style>
