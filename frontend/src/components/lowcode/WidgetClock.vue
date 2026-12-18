<template>
  <div class="widget-clock">
    <div class="wc-time">{{ time }}</div>
    <div class="wc-date">{{ date }}</div>
  </div>
</template>

<script setup lang="ts">
// 大屏时钟部件：实时时间 + 日期
import { onBeforeUnmount, onMounted, ref } from "vue";

const time = ref("");
const date = ref("");
let timer: ReturnType<typeof setInterval>;

function tick() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  time.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  date.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 周${"日一二三四五六"[d.getDay()]}`;
}

onMounted(() => {
  tick();
  timer = setInterval(tick, 1000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped lang="scss">
.widget-clock {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  .wc-time {
    font-size: 40px;
    font-weight: 700;
    color: #35c6ff;
    font-family: Consolas, monospace;
    letter-spacing: 4px;
    text-shadow: 0 0 14px rgba(53, 198, 255, 0.6);
  }
  .wc-date {
    font-size: 14px;
    color: rgba(207, 233, 255, 0.7);
    letter-spacing: 2px;
  }
}
</style>
