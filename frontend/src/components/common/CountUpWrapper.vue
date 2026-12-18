<template>
  <span ref="numRef">{{ display }}</span>
</template>

<script setup lang="ts">
// 数字滚动组件（替代原 CountUpWrapper）：从上一值平滑过渡到新值
import { onBeforeUnmount, ref, watch } from "vue";

const props = defineProps<{
  end: number;
  duration?: number;
}>();

const display = ref("0");
let raf = 0;
let current = 0;

function animate(from: number, to: number) {
  cancelAnimationFrame(raf);
  const start = performance.now();
  const dur = props.duration || 800;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = from + (to - from) * eased;
    display.value = Number.isInteger(to) ? Math.round(val).toLocaleString() : val.toFixed(1);
    if (t < 1) raf = requestAnimationFrame(step);
    else current = to;
  };
  raf = requestAnimationFrame(step);
}

watch(
  () => props.end,
  (val) => {
    animate(current, Number(val) || 0);
  },
  { immediate: true }
);

onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>
