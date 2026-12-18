<template>
  <div class="pano-viewer" ref="wrapRef" :class="{ picking: pickMode }">
    <!-- 全景画布挂载点 -->
    <div ref="glRef" class="pv-gl"></div>

    <!-- 场景切换遮罩 -->
    <div class="pv-fade" :class="{ on: switching }"></div>

    <!-- 顶部工具条：天气切换 + 手动标点 -->
    <div class="pv-toolbar">
      <button
        v-for="w in WEATHERS"
        :key="w.key"
        class="pv-tb"
        :class="{ active: weather === w.key }"
        :title="w.label"
        @click="weather = w.key"
      >
        {{ w.icon }}
      </button>
      <span class="pv-tb-sep"></span>
      <button
        class="pv-tb"
        :class="{ active: pickMode }"
        :title="pickMode ? '退出标点模式' : '点击地图放置标记'"
        @click="pickMode = !pickMode"
      >
        📍
      </button>
      <button
        v-if="customCount > 0"
        class="pv-tb"
        title="清除本场景手动标记"
        @click="clearCustom"
      >
        🗑
      </button>
    </div>

    <!-- 热点层（DOM 投影，随视角移动零漂移） -->
    <div ref="hotspotRef" class="pv-hotspots">
      <div
        v-for="h in visibleHotspots"
        :key="h.key"
        class="pv-hotspot"
        :class="[h.kind, { hidden: h.hidden }]"
        @click="onHotspotClick(h)"
      >
        <div class="ph-pin-wrap">
          <span class="ph-pulse" :class="h.kind"></span>
          <span class="ph-pulse d2" :class="h.kind"></span>
          <span class="ph-pin" :class="h.kind">
            <span class="ph-pin-icon">{{ h.icon }}</span>
          </span>
        </div>
        <span class="ph-label" :class="h.kind">{{ h.label }}</span>
        <div v-if="h.kind === 'custom'" class="ph-actions">
          <button class="ph-edit" title="编辑标记名称" @click.stop="openEdit(h.id, h.label)">✎</button>
          <button class="ph-del" title="删除标记" @click.stop="removeCustom(h.id)">✕</button>
        </div>
      </div>
    </div>

    <!-- 编辑标记弹窗 -->
    <a-modal
      :visible="editOpen"
      title="编辑标记"
      width="380px"
      @cancel="editOpen = false"
      @ok="saveEdit"
    >
      <a-form layout="vertical">
        <a-form-item label="标记名称">
          <a-input v-model:value="editLabel" placeholder="标记名称" />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 加载中 -->
    <div v-if="loading" class="pv-loading">
      <div class="pv-spinner"></div>
      <span>全景加载中…</span>
    </div>
  </div>
</template>

<script setup lang="ts">
// krpano 风格全景查看器（Three.js 自研实现，替代商业 krpano 查看器）：
// - 等距柱状全景球 + 手拖环视 + 滚轮缩放（fov）
// - 热点 DOM 投影（每帧重算，拖动零漂移），点击切换场景（过场遮罩淡入）
// - 静态热点（信息点）点击抛出 info 事件
import { message } from "ant-design-vue";
import http from "@/utils/http";
import * as THREE from "three";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

export type Weather = "sunny" | "rainy" | "snowy";

export interface PanoScene {
  key: string;
  title: string;
  url: string;
  /** 初始朝向（水平角，度） */
  hlookat?: number;
  hotspots: {
    key: string;
    kind: "scene" | "info";
    label: string;
    target?: string; // kind=scene 时指向的目标场景
    yaw: number; // 水平角（度）
    pitch: number; // 俯仰角（度，正=上）
  }[];
}

const props = defineProps<{
  scenes: PanoScene[];
  current: string;
}>();

const emit = defineEmits<{
  (e: "scene-changed", key: string): void;
  (e: "info", label: string): void;
}>();

const wrapRef = ref<HTMLDivElement>();
const glRef = ref<HTMLDivElement>();
const hotspotRef = ref<HTMLDivElement>();
const loading = ref(false);
const switching = ref(false);

// ---------- 天气 / 手动标点 ----------
const WEATHERS: { key: Weather; label: string; icon: string }[] = [
  { key: "sunny", label: "晴天", icon: "☀" },
  { key: "rainy", label: "雨天", icon: "🌧" },
  { key: "snowy", label: "雪天", icon: "❄" }
];
const weather = ref<Weather>("sunny");
const pickMode = ref(false);
const MARKER_LS = "pano-custom-markers-v1";
const editOpen = ref(false);
const editId = ref<number>(0);
const editLabel = ref("");

function openEdit(id: number, label: string) {
  editId.value = id;
  editLabel.value = label;
  editOpen.value = true;
}

async function saveEdit() {
  if (!editLabel.value.trim()) {
    message.warning("标记名称不能为空");
    return;
  }
  try {
    await http.put(`/pano/markers/${editId.value}`, { label: editLabel.value.trim() });
    const m = (customByScene.value[props.current] || []).find((x) => x.id === editId.value);
    if (m) m.label = editLabel.value.trim();
    editOpen.value = false;
    await syncHotspots();
    message.success("标记已更新");
  } catch {
    message.error("更新失败");
  }
}
const customCount = computed(() => (customByScene.value[props.current] || []).length);
const customByScene = ref<Record<string, { id: number; yaw: number; pitch: number; label: string }[]>>(
  loadLocalMarkers()
);
function loadLocalMarkers(): Record<string, { id: number; yaw: number; pitch: number; label: string }[]> {
  // 迁移旧版 localStorage 标记 → 引导使用数据库版
  try {
    const old = JSON.parse(localStorage.getItem(MARKER_LS) || "null");
    return old || {};
  } catch {
    return {};
  }
}
async function loadMarkers(sceneKey: string) {
  try {
    const rows = (await http.get(`/pano/markers`, { params: { scene: sceneKey } })) as any[];
    customByScene.value[sceneKey] = rows.map((r) => ({
      id: r.id,
      yaw: Number(r.yaw),
      pitch: Number(r.pitch),
      label: r.label
    }));
    await syncHotspots();
  } catch {
    /* 拉取失败保持现状 */
  }
}
async function addCustomMarker(yaw: number, pitch: number) {
  const sceneKey = props.current;
  const list = (customByScene.value[sceneKey] = customByScene.value[sceneKey] || []);
  const label = `标记 ${list.length + 1}`;
  try {
    const res: any = await http.post(`/pano/markers`, {
      scene: sceneKey,
      yaw,
      pitch,
      label
    });
    list.push({ id: res.id, yaw, pitch, label });
    await syncHotspots();
  } catch {
    message.error("标记保存失败");
  }
}
async function removeCustom(id: number) {
  try {
    await http.delete(`/pano/markers/${id}`);
  } catch {
    /* ignore */
  }
  for (const key of Object.keys(customByScene.value)) {
    customByScene.value[key] = customByScene.value[key].filter((m) => m.id !== id);
  }
  await syncHotspots();
}
function clearCustom() {
  for (const m of customByScene.value[props.current] || []) {
    void http.delete(`/pano/markers/${m.id}`).catch(() => {});
  }
  customByScene.value[props.current] = [];
  syncHotspots();
}

let renderer: THREE.WebGLRenderer | null = null;
let clock: THREE.Timer | null = null;
let weatherObj: THREE.Object3D | null = null;
let weatherData: { kind: "rain" | "snow"; speeds: number[]; seeds: number[]; dropLen?: number } | null = null;
let raycaster: THREE.Raycaster | null = null;
let downX = 0;
let downY = 0;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let sphere: THREE.Mesh | null = null;
let rafId = 0;

// 视角状态（krpano 同款 lon/lat 模型）
let lon = 0;
let lat = 0;
let fov = 100;
let down = false;
let lastX = 0;
let lastY = 0;
const HOTSPOT_R = 480; // 热点投影球半径（小于全景球 500）

/** 当前场景的热点集合（key = 场景key + 热点名，供 DOM v-for） */
const visibleHotspots = ref<
  { key: string; id?: number; kind: string; icon: string; label: string; px: number; py: number; hidden: boolean; target?: string; yaw?: number; pitch?: number }[]
>([]);

let hotspotAnchors: { el: HTMLElement | null; yaw: number; pitch: number; meta: any }[] = [];

function sceneByName(key: string) {
  return props.scenes.find((s) => s.key === key) || props.scenes[0];
}

async function syncHotspots() {
  const sc = sceneByName(props.current);
  const statics = sc.hotspots.map((h) => ({
    key: sc.key + "_" + h.key,
    kind: h.kind as string,
    icon: h.kind === "scene" ? "➜" : "!",
    label: h.label,
    target: h.target,
    yaw: h.yaw,
    pitch: h.pitch
  }));
  const customs = (customByScene.value[props.current] || []).map((c) => ({
    key: "c_" + c.id,
    kind: "custom",
    icon: "📍",
    label: c.label,
    target: undefined as any,
    yaw: c.yaw,
    pitch: c.pitch
  }));
  const all = [...statics, ...customs];
  visibleHotspots.value = all.map((a) => ({
    key: a.key,
    id: (a as any).id,
    kind: a.kind,
    icon: a.icon,
    label: a.label,
    target: a.target,
    px: 0,
    py: 0,
    hidden: false
  }));
  // 等待 v-for DOM 渲染后收集引用
  await nextTick();
  if (!hotspotRef.value) return;
  const els = [...hotspotRef.value.querySelectorAll(".pv-hotspot")];
  hotspotAnchors = els.map((el, i) => ({
    el: el as HTMLElement,
    yaw: all[i]?.yaw ?? 0,
    pitch: all[i]?.pitch ?? 0,
    meta: visibleHotspots.value[i]
  }));
}

/** 热点球面坐标 → 世界坐标 */
function hotspotWorld(yawDeg: number, pitchDeg: number) {
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  return new THREE.Vector3(
    HOTSPOT_R * Math.cos(pitch) * Math.cos(yaw),
    HOTSPOT_R * Math.sin(pitch),
    HOTSPOT_R * Math.cos(pitch) * Math.sin(yaw)
  );
}

/** 相机朝向角（lon）→ 热点是否在当前视野方向的前方（简化背面剔除） */
function projectHotspots() {
  if (!camera || !wrapRef.value) return;
  const w = wrapRef.value.clientWidth;
  const h = wrapRef.value.clientHeight;
  const v = new THREE.Vector3();
  for (const a of hotspotAnchors) {
    if (!a.el) continue;
    v.copy(hotspotWorld(a.yaw, a.pitch)).project(camera);
    const behind = v.z > 1;
    // 视锥内且朝向合适才显示
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    a.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    a.el.style.display = behind ? "none" : "";
    a.meta.hidden = behind;
  }
}

// ---------- 加载全景贴图 ----------
const texLoader = new THREE.TextureLoader();
texLoader.crossOrigin = "anonymous";

function loadSceneTexture(url: string) {
  return new Promise<THREE.Texture>((resolve, reject) => {
    texLoader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.mapping = THREE.EquirectangularReflectionMapping;
      resolve(tex);
    }, undefined, () => reject(new Error("pano load failed")));
  });
}

async function applyScene(key: string, resetLook: boolean) {
  const sc = sceneByName(key);
  loading.value = true;
  try {
    const tex = await loadSceneTexture(sc.url);
    if (!sphere) return;
    (sphere.material as THREE.MeshBasicMaterial).map = tex;
    (sphere.material as THREE.MeshBasicMaterial).needsUpdate = true;
    syncHotspots();
    if (resetLook) {
      lon = sc.hlookat || 0;
      lat = 0;
      fov = 100;
      updateCamera();
    }
    emit("scene-changed", key);
  } finally {
    loading.value = false;
  }
}

// ---------- 天气粒子（雨丝 / 雪花，环绕相机下落） ----------
function disposeWeather() {
  if (!weatherObj || !scene) return;
  scene.remove(weatherObj);
  weatherObj.traverse((o: any) => {
    o.geometry?.dispose?.();
    const m = o.material;
    if (m?.dispose) {
      m.map?.dispose?.();
      m.dispose();
    }
  });
  weatherObj = null;
  weatherData = null;
}

const AREA_R = 6;
const AREA_H = 8;

function buildWeatherParticles(kind: "rain" | "snow") {
  if (!scene) return;
  disposeWeather();
  const count = kind === "rain" ? 350 : 450;
  const speeds: number[] = [];
  const seeds: number[] = [];
  let obj: THREE.Object3D;

  if (kind === "rain") {
    const pos = new Float32Array(count * 6);
    const len = 0.35;
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * AREA_R * 2;
      const y = Math.random() * AREA_H - 1;
      const z = (Math.random() - 0.5) * AREA_R * 2;
      pos.set([x, y, z, x, y - len, z], i * 6);
      speeds.push(4 + Math.random() * 4);
      seeds.push(len);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    obj = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xa9c8e0, transparent: true, opacity: 0.45 })
    );
    weatherData = { kind, speeds, seeds };
  } else {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * AREA_R * 2, Math.random() * AREA_H - 1, (Math.random() - 0.5) * AREA_R * 2], i * 3);
      speeds.push(0.3 + Math.random() * 0.4);
      seeds.push(Math.random() * Math.PI * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.5, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    obj = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.05,
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    }));
    weatherData = { kind, speeds, seeds };
  }
  weatherObj = obj;
  scene.add(obj);
}

function updateWeather(dt: number, elapsed: number) {
  if (!weatherObj || !weatherData) return;
  const attr = (weatherObj as any).geometry.getAttribute("position") as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  const { speeds, seeds } = weatherData;
  if (weatherData.kind === "rain") {
    const len = weatherData.dropLen ?? 0.35;
    for (let i = 0; i < speeds.length; i++) {
      const i6 = i * 6;
      let y = arr[i6 + 1] - speeds[i] * dt;
      if (y < -2) y += AREA_H;
      arr[i6 + 1] = y;
      arr[i6 + 4] = y - len;
    }
  } else {
    for (let i = 0; i < speeds.length; i++) {
      const i3 = i * 3;
      let y = arr[i3 + 1] - speeds[i] * dt;
      if (y < -2) y += AREA_H;
      arr[i3 + 1] = y;
      arr[i3] += Math.sin(elapsed * 0.9 + seeds[i]) * dt * 0.08;
    }
  }
  attr.needsUpdate = true;
}

/** 应用天气：粒子切换 + 亮度微调（雨雪略压暗） */
function applyWeather() {
  const w = weather.value;
  const mat = (sphere?.material as THREE.MeshBasicMaterial) || null;
  mat?.color.setScalar(w === "sunny" ? 1.6 : w === "rainy" ? 1.25 : 1.45);
  if (w === "rainy") buildWeatherParticles("rain");
  else if (w === "snowy") buildWeatherParticles("snow");
  else disposeWeather();
}

/** 热点点击分发：场景切换 / 信息点事件；手动标记删除走 ✕ 按钮 */
function onHotspotClick(h: any) {
  if (h.kind === "scene") switchScene(h.target);
  else if (h.kind === "info") emit("info", h.label);
  else if (h.kind === "custom") {
    editId.value = h.id;
    editLabel.value = h.label;
    editOpen.value = true;
  }
}

// ---------- 手动标点：拾取模式点击放置 ----------
function placeMarkerAt(clientX: number, clientY: number) {
  if (!raycaster || !camera || !sphere) return;
  const rect = renderer!.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObject(sphere, false);
  if (!hits.length) return;
  const p = hits[0].point;
  const r = p.length();
  const yaw = Number(THREE.MathUtils.radToDeg(Math.atan2(p.z, p.x)).toFixed(1));
  const pitch = Number(THREE.MathUtils.radToDeg(Math.asin(p.y / r)).toFixed(1));
  // 近邻已有手动标记 → 视为删除该标记(方便修正误放)
  const near = (customByScene.value[props.current] || []).find(
    (m) => Math.abs(((m.yaw - yaw + 540) % 360) - 180) < 8 && Math.abs(m.pitch - pitch) < 6
  );
  if (near) {
    removeCustom(near.id);
    message.info(`已删除「${near.label}」`);
    return;
  }
  addCustomMarker(yaw, pitch);
}

/** 切换场景（过场遮罩淡入 → 换贴图 → 淡出） */
async function switchScene(key: string) {
  if (key === props.current || switching.value) return;
  switching.value = true;
  await new Promise((r) => setTimeout(r, 420));
  await applyScene(key, true);
  await new Promise((r) => setTimeout(r, 180));
  switching.value = false;
}

function updateCamera() {
  if (!camera) return;
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon);
  camera.lookAt(
    500 * Math.sin(phi) * Math.cos(theta),
    500 * Math.cos(phi),
    500 * Math.sin(phi) * Math.sin(theta)
  );
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

// ---------- 交互：拖动环视 + 滚轮缩放 ----------
function bindControls(dom: HTMLElement) {
  dom.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    down = true;
    downX = e.clientX;
    downY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    dom.setPointerCapture(e.pointerId);
    dom.style.cursor = pickMode ? "crosshair" : "grabbing";
  });
  dom.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    lon += dx * (fov / 600);
    lat += dy * (fov / 600);
    lat = Math.max(-85, Math.min(85, lat));
    updateCamera();
  });
  dom.addEventListener("pointerup", (e) => {
    down = false;
    dom.style.cursor = pickMode ? "crosshair" : "grab";
    try {
      dom.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    // 标点模式：未发生拖动(位移<6px)时视为点击 → 放置标记
    const moved = Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY);
    if (pickMode && moved < 6) placeMarkerAt(e.clientX, e.clientY);
  });
  dom.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      fov += e.deltaY > 0 ? 6 : -6;
      fov = Math.max(40, Math.min(120, fov));
      updateCamera();
    },
    { passive: false }
  );
  dom.style.cursor = "grab";
}

// ---------- 对外接口 ----------
function lookAt(yawDeg: number) {
  lon = yawDeg;
  updateCamera();
}

defineExpose({ lookAt });

// ---------- 生命周期 ----------
let ro: ResizeObserver | null = null;

function onResize() {
  const wrap = wrapRef.value;
  if (!wrap || !renderer || !camera) return;
  const w = wrap.clientWidth || 1;
  const h = wrap.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  projectHotspots();
}

onMounted(async () => {
  const wrap = wrapRef.value!;
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  glRef.value!.appendChild(renderer.domElement);

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(fov, wrap.clientWidth / wrap.clientHeight, 0.1, 1100);
  raycaster = new THREE.Raycaster();
  clock = new THREE.Timer();

  // 全景球（内表面）
  const geo = new THREE.SphereGeometry(500, 64, 40);
  geo.scale(-1, 1, 1); // 翻转内表面
  const mat = new THREE.MeshBasicMaterial({ color: "#062038" });
  sphere = new THREE.Mesh(geo, mat);
  (mat.color as any).setScalar(1.6); // 亮度增益：贴图原片偏暗，提亮后适配大屏
  scene.add(sphere);

  bindControls(renderer.domElement);

  ro = new ResizeObserver(onResize);
  ro.observe(wrap);

  const loop = () => {
    rafId = requestAnimationFrame(loop);
    clock?.update();
    const dt = Math.min(clock?.getDelta() ?? 0, 0.05);
    updateWeather(dt, clock?.getElapsed() ?? 0);
    if (renderer && scene && camera) renderer.render(scene, camera);
    projectHotspots();
  };
  loop();

  await applyScene(props.current || props.scenes[0]?.key, true);
  loadMarkers(props.current || props.scenes[0]?.key);
  applyWeather();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
  ro?.disconnect();
  ro = null;
  disposeWeather();
  if (sphere) {
    sphere.geometry.dispose();
    const m = sphere.material as THREE.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
    sphere = null;
  }
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
  scene = null;
  camera = null;
});

// 标点模式切换 → 更新画布光标
watch(pickMode, (v) => {
  const dom = renderer?.domElement;
  if (dom) dom.style.cursor = v ? "crosshair" : "grab";
});

// 天气切换 → 粒子/亮度联动
watch(weather, () => applyWeather());

// 场景切换响应
watch(
  () => props.current,
  (key) => {
    applyScene(key, false);
    loadMarkers(key);
  }
);
</script>

<style scoped lang="scss">
.pano-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  background: #03121f;
  .pv-gl {
    width: 100%;
    height: 100%;
  }
  &.picking .pv-gl {
    cursor: crosshair;
  }
  .pv-fade {
    position: absolute;
    inset: 0;
    z-index: 6;
    background: #020e1a;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.4s ease;
    &.on {
      opacity: 1;
    }
  }
  .pv-loading {
    position: absolute;
    inset: 0;
    z-index: 8;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: rgba(2, 14, 26, 0.75);
    color: #9fd4ff;
    font-size: 13px;
    letter-spacing: 2px;
    .pv-spinner {
      width: 34px;
      height: 34px;
      border: 3px solid rgba(53, 198, 255, 0.25);
      border-top-color: #35c6ff;
      border-radius: 50%;
      animation: pv-spin 0.9s linear infinite;
    }
  }
}
@keyframes pv-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>

<style lang="scss">
/* 热点元素由 viewer 动态投影，样式全局（组件根类名限定作用域） */
.pano-viewer {
  .pv-hotspots {
    position: absolute;
    inset: 0;
    z-index: 4;
    overflow: hidden;
    pointer-events: none;
  }
  .pv-toolbar {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 9;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 16px;
    background: rgba(3, 20, 36, 0.8);
    border: 1px solid rgba(0, 136, 240, 0.5);
    backdrop-filter: blur(4px);
    .pv-tb {
      width: 30px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      border-radius: 4px;
      background: transparent;
      cursor: pointer;
      font-size: 14px;
      color: rgba(207, 233, 255, 0.85);
      transition: all 0.15s;
      &:hover {
        background: rgba(0, 136, 240, 0.35);
        color: #fff;
      }
      &.active {
        background: rgba(0, 136, 240, 0.55);
        color: #fff;
        box-shadow: 0 0 8px rgba(53, 198, 255, 0.6);
      }
    }
    .pv-tb-sep {
      width: 1px;
      height: 16px;
      background: rgba(0, 136, 240, 0.5);
      margin: 0 2px;
    }
  }
  .pv-hotspot {
    position: absolute;
    left: 0;
    top: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    pointer-events: auto;
    cursor: pointer;
    .ph-pin-wrap {
      position: relative;
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: ph-bob 2.6s ease-in-out infinite;
    }
    .ph-pin {
      position: relative;
      z-index: 2;
      width: 26px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      border: 2px solid #fff;
      background: linear-gradient(180deg, #35c6ff, #0088f0);
      box-shadow: 0 4px 12px rgba(0, 10, 25, 0.7), 0 0 14px rgba(53, 198, 255, 0.8);
      .ph-pin-icon {
        font-size: 12px;
        font-weight: 700;
        color: #fff;
        text-shadow: 0 1px 2px rgba(0, 10, 25, 0.7);
      }
      &.info {
        background: linear-gradient(180deg, #ffd04b, #faad14);
      }
      &.custom {
        background: linear-gradient(180deg, #ffb46b, #ff7a3c);
        box-shadow: 0 4px 12px rgba(255, 122, 60, 0.7), 0 0 14px rgba(255, 160, 60, 0.6);
      }
    }
    .ph-pulse {
      position: absolute;
      inset: 0;
      margin: auto;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2px solid rgba(53, 198, 255, 0.75);
      animation: ph-ping 1.8s ease-out infinite;
      &.d2 {
        animation-delay: 0.9s;
      }
      &.info {
        border-color: rgba(255, 208, 75, 0.75);
      }
      &.custom {
        border-color: rgba(255, 160, 60, 0.8);
      }
    }
    .ph-label {
      padding: 4px 12px;
      font-size: 13px;
      font-weight: 600;
      color: #fff;
      background: rgba(3, 20, 36, 0.88);
      border: 1.5px solid #fff;
      border-radius: 14px;
      white-space: nowrap;
      box-shadow: 0 3px 12px rgba(0, 10, 25, 0.65);
      text-shadow: 0 1px 2px rgba(0, 10, 25, 0.8);
      transition: all 0.15s;
    }
    &:hover .ph-label {
      color: #fff;
      border-color: #ffd04b;
      background: rgba(0, 90, 160, 0.95);
      transform: scale(1.06);
    }
    &.custom .ph-ring {
      background: rgba(255, 160, 60, 0.85);
      border-color: #fff;
      box-shadow: 0 0 14px rgba(255, 160, 60, 0.9);
    }
    &.custom .ph-label {
      border-color: #ffb46b;
    }
    &.custom:hover .ph-label {
      border-color: #ffb46b;
    }
  }
}
</style>
<style lang="scss">
/* 工具条与操作按钮（动态投影元素，全局样式块） */
.pano-viewer {
  .pv-toolbar {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 9;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 16px;
    background: rgba(3, 20, 36, 0.8);
    border: 1px solid rgba(0, 136, 240, 0.5);
    backdrop-filter: blur(4px);
  }
  .pv-tb {
    width: 30px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
    font-size: 14px;
    color: rgba(207, 233, 255, 0.85);
    transition: all 0.15s;
    &:hover {
      background: rgba(0, 136, 240, 0.35);
      color: #fff;
    }
    &.active {
      background: rgba(0, 136, 240, 0.55);
      color: #fff;
      box-shadow: 0 0 8px rgba(53, 198, 255, 0.6);
    }
  }
  .pv-tb-sep {
    width: 1px;
    height: 16px;
    background: rgba(0, 136, 240, 0.5);
    margin: 0 2px;
  }
  .pv-hotspot {
    .ph-actions {
      display: flex;
      gap: 4px;
      position: absolute;
      right: 4px;
      top: 4px;
      z-index: 3;
    }
    .ph-edit,
    .ph-del {
      width: 20px;
      height: 20px;
      display: none;
      align-items: center;
      justify-content: center;
      border: 1.5px solid #fff;
      border-radius: 50%;
      cursor: pointer;
      font-size: 10px;
      color: #fff;
      box-shadow: 0 2px 8px rgba(0, 10, 25, 0.6);
      transition: all 0.15s;
    }
    .ph-edit {
      background: #0088f0;
      &:hover {
        background: #00aaff;
        transform: scale(1.15);
      }
    }
    .ph-del {
      background: #e5484d;
      &:hover {
        background: #ff6b6b;
        transform: scale(1.15);
      }
    }
    &:hover .ph-actions {
      display: flex;
    }
  }
}
@keyframes ph-ping {
  0% {
    transform: scale(0.45);
    opacity: 1;
  }
  100% {
    transform: scale(2);
    opacity: 0;
  }
}
@keyframes ph-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-5px);
  }
}
</style>
