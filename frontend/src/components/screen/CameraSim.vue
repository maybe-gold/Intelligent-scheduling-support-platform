<template>
  <div class="camera-sim" :style="{ background }">
    <canvas ref="canvasRef"></canvas>
    <div class="cam-overlay top-left">
      <span class="rec-dot"></span> REC
    </div>
    <div class="cam-overlay top-right">{{ name }}</div>
    <div class="cam-overlay bottom-left">{{ timeText }}</div>
    <div class="cam-overlay bottom-right">1080P · 星枢演示流</div>
    <div v-if="paused" class="cam-paused">已停止拉流</div>
  </div>
</template>

<script setup lang="ts">
// Canvas 程序化"摄像头画面"：车道 + 移动车辆 + 噪点 + 时间戳，替代 flv/hls 真实流
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  name?: string;
  paused?: boolean;
  seed?: number;
  background?: string;
}>();

const canvasRef = ref<HTMLCanvasElement>();
const timeText = ref("");
let raf = 0;
let timer: any = null;
let t = (props.seed || 1) * 100;

function draw() {
  const cv = canvasRef.value;
  if (!cv) return;
  const w = (cv.width = cv.clientWidth || 320);
  const h = (cv.height = cv.clientHeight || 180);
  const ctx = cv.getContext("2d")!;
  t += 1;

  // 场地底色
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#182b3a");
  grad.addColorStop(1, "#0c1a26");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 地面标线（车道）
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.setLineDash([14, 10]);
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (h / 3) * i);
    ctx.lineTo(w, (h / 3) * i);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 闸机横杆（一道卡意象）
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(0, h * 0.08, w * 0.32, 6);
  ctx.fillRect(0, h * 0.55, w * 0.32, 6);

  // 移动车辆（不同车道不同速度方向）
  const cars = 4;
  for (let i = 0; i < cars; i++) {
    const lane = i % 3;
    const y = (h / 3) * lane + h / 6 + Math.sin(t / 40 + i) * 2;
    const speed = 0.6 + i * 0.35;
    const x = ((t * speed + i * 200) % (w + 80)) - 40;
    const cw = 26 + i * 4;
    const chh = 12 + (i % 2) * 3;
    ctx.fillStyle = ["#3b6ea5", "#58899e", "#7a5f9e", "#4a8a6a"][i];
    ctx.beginPath();
    ctx.roundRect(x, y - chh / 2, cw, chh, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(x + cw * 0.65, y - chh / 2 + 2, cw * 0.22, chh - 4);
  }

  // 噪点（模拟视频压缩颗粒）
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  // 顶部光晕
  const halo = ctx.createRadialGradient(w / 2, 0, 10, w / 2, 0, h);
  halo.addColorStop(0, "rgba(53,198,255,0.10)");
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  raf = requestAnimationFrame(draw);
}

onMounted(() => {
  draw();
  timer = setInterval(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    timeText.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }, 500);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  clearInterval(timer);
});
</script>

<style scoped lang="scss">
.camera-sim {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 4px;
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .cam-overlay {
    position: absolute;
    font-size: 11px;
    color: rgba(255, 255, 255, 0.85);
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
    font-family: Consolas, monospace;
    &.top-left { top: 6px; left: 8px; display: flex; align-items: center; gap: 4px; }
    &.top-right { top: 6px; right: 8px; }
    &.bottom-left { bottom: 6px; left: 8px; }
    &.bottom-right { bottom: 6px; right: 8px; color: rgba(255, 255, 255, 0.45); }
  }
  .rec-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #e5484d;
    animation: blink 1.2s infinite;
  }
  .cam-paused {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 14px;
    letter-spacing: 2px;
  }
}
@keyframes blink {
  0%, 60% { opacity: 1; }
  61%, 100% { opacity: 0.2; }
}
</style>
