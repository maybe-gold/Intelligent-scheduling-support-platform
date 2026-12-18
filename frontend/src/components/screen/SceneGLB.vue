<template>
  <div ref="wrapRef" class="scene-glb" :class="{ 'sg-fs-on': fsMode }">
    <canvas ref="canvasRef" class="sg-canvas"></canvas>
    <!-- CSS2D 标注层（点位标记随模型变换） -->
    <div ref="labelRef" class="sg-labels"></div>
    <!-- 加载动画：旋转双环 + 模型名 + 流光进度 -->
    <div v-if="loading" class="sg-mask">
      <div class="sg-loader">
        <div class="sl-rings">
          <span class="sl-ring"></span>
          <span class="sl-ring sl-ring2"></span>
          <span class="sl-core">{{ progress >= 100 ? "✓" : "3D" }}</span>
        </div>
        <div class="sl-title">模型加载中 · {{ loadingName }}</div>
        <div class="sl-bar">
          <div class="sl-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <div class="sl-meta">
          <span class="sl-pct">{{ progress }}%</span>
          <span class="sl-tip">{{ progress >= 100 ? "正在构建三维场景…" : "正在拉取三维资产…" }}</span>
        </div>
      </div>
    </div>
    <!-- 加载失败 -->
    <div v-else-if="error" class="sg-mask">
      <span class="sg-text">{{ error }}</span>
    </div>
    <div v-if="!loading && !error" class="sg-hint">
      左键旋转 · 滚轮缩放 · 右键平移 · 点击点位看数据
    </div>
    <!-- 取点调试面板（?pick=1）：双击模型采集街道路线的分数坐标 -->
    <div v-if="pickMode" class="sg-picker">
      <div class="sp-head">取点模式 · 双击模型采集街道点</div>
      <ol class="sp-list">
        <li v-for="(p, i) in pickedPoints" :key="i">
          #{{ i + 1 }} · fx {{ p[0].toFixed(3) }} / fy {{ p[1].toFixed(3) }} /
          fz
          {{ p[2].toFixed(3) }}
        </li>
      </ol>
      <div class="sp-actions">
        <button class="sp-btn" @click="copyPicked">
          {{ copied ? "已复制" : "复制全部" }}
        </button>
        <button class="sp-btn" @click="pickedPoints = []">清空</button>
      </div>
    </div>
    <!-- 巡检 + 全屏：选择路线后相机接管，沿街行驶；全屏时模型模块铺满视口 -->
    <div v-if="!loading && !error" class="sg-patrol">
      <button
        class="sgp-btn"
        :class="{ active: fsMode }"
        @click="toggleFullscreen"
      >
        {{ fsMode ? "⤡ 退出全屏" : "⛶ 全屏" }}
      </button>
      <div class="sgp-col">
        <button
          class="sgp-btn"
          :class="{ active: patrolMode }"
          @click="patrolMenuOpen = !patrolMenuOpen"
        >
          {{ patrolMode ? "巡检中…" : "▶ 街道巡检" }}
        </button>
        <div v-if="patrolMenuOpen" class="sgp-menu">
        <button
          v-for="(r, i) in STREET_ROUTES"
          :key="r.name"
          class="sgp-item"
          :class="{ active: patrolMode && patrolKind === 'route' && patrolRouteIdx === i }"
          :disabled="!routeRuntime.length"
          @click="startPatrol(i)"
        >
          {{ r.name }}
        </button>
        <button
          class="sgp-item"
          :class="{ active: patrolMode && patrolKind === 'orbit' }"
          @click="startOrbit"
        >
          总览巡检 · 环绕一周
        </button>
        <button v-if="patrolMode" class="sgp-item sgp-exit" @click="stopPatrol">
          退出巡检
        </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// GLB 三维模型查看器：Three.js + GLTFLoader + OrbitControls
// 自动适配模型尺寸、自动巡航旋转、CSS2D 业务点位标注，卸载时完整释放 GPU 资源
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  CSS2DRenderer,
  CSS2DObject,
} from "three/examples/jsm/renderers/CSS2DRenderer.js";
import * as THREE from "three";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

export interface GlbMarker {
  key: string;
  name: string;
  /** 模型包围盒分数坐标（0~1），任意尺寸模型都能落在合理位置 */
  fx: number;
  fy: number;
  fz: number;
}

export type Weather = "sunny" | "rainy" | "snowy" | "storm" | "foggy" | "dusk";

export interface GlbCamera {
  key: string;
  name: string;
  fx: number;
  fy: number;
  fz: number;
}

const props = withDefaults(
  defineProps<{
    src: string;
    autoRotate?: boolean;
    markers?: GlbMarker[];
    cameras?: GlbCamera[];
    weather?: Weather;
    loadingName?: string;
  }>(),
  {
    autoRotate: true,
    markers: () => [],
    cameras: () => [],
    weather: "sunny",
    loadingName: "",
  },
);

const loadingName = computed(
  () =>
    props.loadingName ||
    decodeURIComponent(props.src.split("/").pop() || "").replace(/\.glb$/i, ""),
);

const emit = defineEmits<{
  (e: "zoneClick", zone: { key: string; name: string }): void;
  (e: "cameraClick", cam: GlbCamera): void;
}>();

const wrapRef = ref<HTMLDivElement>();
const canvasRef = ref<HTMLCanvasElement>();
const labelRef = ref<HTMLDivElement>();
const loading = ref(false);
const progress = ref(0);
const error = ref("");

let renderer: THREE.WebGLRenderer | null = null;
let labelRenderer: CSS2DRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let grid: THREE.GridHelper | null = null;
let sky: THREE.Mesh | null = null;
let skyUniforms: Record<string, THREE.IUniform> | null = null;
let clock: THREE.Timer | null = null;
let hemiLight: THREE.HemisphereLight | null = null;
let sunLight: THREE.DirectionalLight | null = null;
let rimLight: THREE.DirectionalLight | null = null;
let particleObj: THREE.Object3D | null = null;
let particleData: {
  type: "rain" | "snow";
  speeds: number[];
  seeds: number[];
  dropLen?: number;
} | null = null;
let model: THREE.Object3D | null = null;
let lastBox: THREE.Box3 | null = null;
let lastScale = 1;
let markerObjects: CSS2DObject[] = [];
let cameraObjects: CSS2DObject[] = [];
let dracoLoader: DRACOLoader | null = null;

/**
 * 街道路线动画（demo）：points 为包围盒分数坐标（fx/fz 水平占比 0-1，fy 高度占比），
 * 与业务点位同一坐标系——贴合真实街道 = 手调各转折点的 fx/fz。
 * 加一条路线往数组添一项即可；closed = 是否闭环巡游。
 */
const STREET_ROUTES: {
  name: string;
  color: number;
  closed: boolean;
  points: [number, number, number][];
}[] = [
  {
    name: "老城街道巡游线",
    color: 0x35c6ff,
    closed: false,
    // 取点模式实测的后街路线：右后 → 沿街向左 → x≈0.66 转向前 → z≈0.29 左转至前缘
    points: [
      [0.985, 0.165, 0.865],
      [0.882, 0.165, 0.861],
      [0.771, 0.165, 0.861],
      [0.666, 0.189, 0.857],
      [0.661, 0.165, 0.607],
      [0.661, 0.165, 0.274],
      [0.417, 0.165, 0.296],
      [0.289, 0.165, 0.299],
      [0.282, 0.165, 0.009],
    ],
  },
  {
    name: "横街巡游线",
    color: 0xff5f5f,
    closed: false,
    // 取点模式实测的横街路线：右前缘 → 深入街区 → 两次左拐 → 左边缘
    points: [
      [0.663, 0.165, 0.022],
      [0.656, 0.165, 0.298],
      [0.298, 0.165, 0.303],
      [0.284, 0.165, 0.556],
      [0.287, 0.165, 0.86],
      [0.002, 0.165, 0.854],
    ],
  },
];

let routeRuntime: {
  curve: THREE.CatmullRomCurve3;
  tube: THREE.Mesh;
  tubeMat: THREE.MeshBasicMaterial;
  speed: number;
  t: number;
}[] = [];

/** 流动条纹贴图：灰度渐变条纹，材质 color 负责着色，offset 每帧平移即成流光 */
function makeFlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 8;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, "rgba(255,255,255,0.05)");
  g.addColorStop(0.55, "rgba(255,255,255,0.85)");
  g.addColorStop(0.8, "rgba(255,255,255,0.15)");
  g.addColorStop(1, "rgba(255,255,255,0.05)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
let rafId = 0;
let resizeOb: ResizeObserver | null = null;
let disposed = false;

/** 释放当前模型的几何体 / 材质 / 纹理 */
function disposeModel() {
  clearRoutes(); // 路线动画随模型一起清理
  if (!model || !scene) return;
  scene.remove(model);
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
  model = null;
}

function disposeMaterial(mat: THREE.Material) {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const v = record[key];
    if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
  }
  mat.dispose();
}

/** 将模型居中、落地、等比缩放到统一视野，并复位相机 */
function fitModel(obj: THREE.Object3D) {
  if (!scene || !camera || !controls) return;
  lastBox = new THREE.Box3().setFromObject(obj);
  const size = lastBox.getSize(new THREE.Vector3());
  const center = lastBox.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 9 / maxDim;
  lastScale = scale;
  obj.scale.setScalar(scale);
  obj.position.set(
    -center.x * scale,
    -lastBox.min.y * scale,
    -center.z * scale,
  );

  const h = size.y * scale;
  // 注视点压低（h*0.22）：模型整体在画面中上移，底部少占、天空少留
  controls.target.set(0, h * 0.22, 0);

  // 撑满视口：由容器宽高比 + FOV 反推相机距离。宽/高两轴各算一个"刚好装下"的距离，
  // 取较大者（较大者同时保证两轴都不出框，被约束的一轴按 125% 留边 → 初始视角更远）
  const wrap = wrapRef.value;
  const aspect =
    wrap && wrap.clientHeight ? wrap.clientWidth / wrap.clientHeight : 1.7;
  const halfFov = Math.tan((camera.fov * Math.PI) / 360);
  const spanW = Math.max(size.x, size.z) * scale * 0.45; // 横向：模型最长边 ×1.25
  const spanH = Math.max(h, 2) * -0.5; // 纵向：含标注与天空余量
  const dist = Math.max(spanW / (2 * halfFov * aspect), spanH / (2 * halfFov));

  // 斜俯视方向沿用原机位角度，按精确距离放置相机
  const dir = new THREE.Vector3(0.66, 0.38, 0.66).normalize();
  camera.position
    .copy(new THREE.Vector3(0, h * 0.22, 0))
    .addScaledVector(dir, dist);
  homePos.copy(camera.position); // 记录初始视角：巡检结束自动切回的目标
  homeTarget.copy(controls.target);
  controls.maxDistance = 60;
  controls.update();
  placeMarkers();
  placeCameras();
  buildRoutes();
}

/** 依据包围盒分数坐标放置业务点位标注（CSS2D，随模型变换） */
function placeMarkers() {
  if (!scene || !lastBox) return;
  markerObjects.forEach((m) => scene!.remove(m));
  markerObjects = [];
  const size = lastBox.getSize(new THREE.Vector3());
  for (const mk of props.markers) {
    const el = document.createElement("div");
    el.className = "glb-marker";
    el.innerHTML = `<span class="gm-pulse"></span><span class="gm-label">${mk.name}</span>`;
    el.addEventListener("click", () =>
      emit("zoneClick", { key: mk.key, name: mk.name }),
    );
    const obj = new CSS2DObject(el);
    // 分数坐标（fx/fz 水平占比，fy 高度占比）→ 模型局部坐标 → 应用与模型一致的缩放和平移
    const local = new THREE.Vector3(
      lastBox.min.x + size.x * mk.fx,
      lastBox.min.y + size.y * mk.fy,
      lastBox.min.z + size.z * mk.fz,
    );
    obj.position.copy(
      local
        .multiplyScalar(lastScale)
        .add(model?.position ?? new THREE.Vector3()),
    );
    scene.add(obj);
    markerObjects.push(obj);
  }
}

/** 放置摄像头监控点位（📷 图标，点击弹实时画面）——换算与业务点位一致 */
function placeCameras() {
  if (!scene || !lastBox) return;
  cameraObjects.forEach((m) => scene!.remove(m));
  cameraObjects = [];
  const size = lastBox.getSize(new THREE.Vector3());
  for (const cam of props.cameras) {
    const el = document.createElement("div");
    el.className = "glb-cam";
    el.innerHTML = `<span class="gc-badge">📷</span><span class="gc-name">${cam.name}</span>`;
    el.addEventListener("click", () => emit("cameraClick", { ...cam }));
    const obj = new CSS2DObject(el);
    const local = new THREE.Vector3(
      lastBox.min.x + size.x * cam.fx,
      lastBox.min.y + size.y * cam.fy,
      lastBox.min.z + size.z * cam.fz,
    );
    obj.position.copy(
      local
        .multiplyScalar(lastScale)
        .add(model?.position ?? new THREE.Vector3()),
    );
    scene.add(obj);
    cameraObjects.push(obj);
  }
}

watch(
  () => props.markers,
  () => placeMarkers(),
  { deep: true },
);

watch(
  () => props.cameras,
  () => placeCameras(),
  { deep: true },
);

/** 清理街道路线动画对象（几何体 / 材质 / 贴图一并释放） */
function clearRoutes() {
  if (!scene) return;
  for (const r of routeRuntime) {
    scene.remove(r.tube);
    r.tube.geometry.dispose();
    r.tubeMat.map?.dispose();
    r.tubeMat.dispose();
  }
  routeRuntime = [];
}

/** 构建街道路线：分数坐标 → 世界坐标（与业务点位同一换算），虚线路径 + 巡游光点 */
function buildRoutes() {
  clearRoutes();
  if (!scene || !lastBox || !model) return;
  // 路线转折点按新奥尔良模型的街道调校，换模型需重新校准
  if (!props.src.includes("new-orleans-old-quarter")) return;
  const size = lastBox.getSize(new THREE.Vector3());
  const toWorld = (p: [number, number, number]) => {
    const v = new THREE.Vector3(
      lastBox.min.x + size.x * p[0],
      lastBox.min.y + size.y * p[1],
      lastBox.min.z + size.z * p[2],
    );
    return v
      .multiplyScalar(lastScale)
      .add(model?.position ?? new THREE.Vector3())
      .add(new THREE.Vector3(0, 0.06, 0)); // 整体抬高 0.06 世界单位，避免与路面 z-fighting
  };

  for (const r of STREET_ROUTES) {
    const curve = new THREE.CatmullRomCurve3(
      r.points.map(toWorld),
      r.closed,
      "catmullrom",
      0.4,
    );
    // 路径管道（半径 0.1 世界单位）：条纹贴图沿管道流动 → 脉冲流光效果
    const tubeGeo = new THREE.TubeGeometry(curve, 220, 0.03, 8, r.closed);
    const tex = makeFlowTexture();
    tex.repeat.set(Math.max(4, Math.round(curve.getLength() / 0.5)), 1);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: r.color,
      map: tex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(tube);
    routeRuntime.push({
      curve,
      tube,
      tubeMat,
      speed: 0.018,
      t: routeRuntime.length * 0.37,
    });
  }
}

/** 每帧推进路线动画：条纹沿管道流动 */
function updateRoutes(dt: number) {
  for (const r of routeRuntime) {
    r.t = (r.t + dt * r.speed) % 1;
    if (r.tubeMat.map) r.tubeMat.map.offset.x -= dt * 0.7;
  }
}

// —— 巡检模式：相机接管——路线巡检（车辆视角沿轨迹单向行驶）或总览巡检（环绕一周），结束自动切回初始视角 ——
const patrolMode = ref(false);
const patrolKind = ref<"route" | "orbit">("route");
const patrolRouteIdx = ref(-1);
const patrolMenuOpen = ref(false);
let patrol: {
  kind: "route" | "orbit";
  t: number;
  startAngle: number;
  lookTarget: THREE.Vector3;
  returning: boolean;
} | null = null;
let prePatrol: {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  autoRotate: boolean;
} | null = null;
const homePos = new THREE.Vector3(); // 初始视角（fitModel 每次刷新），巡检结束自动切回的目标
const homeTarget = new THREE.Vector3();

// —— 巡检参数（手动调优区：只改这里，不用翻逻辑）——
const PATROL_SPEED = 0.14; // 路线巡检行驶速度（世界单位/秒）
const PATROL_EYE_HEIGHT = 0.15; // 街道视角视高（越低越贴地）
const PATROL_DAMPING = 1.3; // 相机阻尼：越小视角过渡越渐进（高度变化越平缓）
const PATROL_ORBIT_HEIGHT = 4.0; // 总览巡检相机高度
const PATROL_ORBIT_RADIUS = 12; // 总览巡检环绕半径
const PATROL_ORBIT_SECONDS = 40; // 总览环绕一周时长（秒）

function beginTakeover() {
  patrolMenuOpen.value = false;
  if (!prePatrol) {
    prePatrol = {
      pos: camera!.position.clone(),
      target: controls!.target.clone(),
      autoRotate: controls!.autoRotate,
    };
  }
  patrolMode.value = true;
  controls.autoRotate = false;
  controls.enabled = false; // 巡检中接管相机（退出后恢复自由拖拽）
}

function startPatrol(idx: number) {
  if (!camera || !controls) return;
  if (!routeRuntime[idx]) return; // 当前模型没有路线数据（非新奥尔良模型时为空）
  beginTakeover();
  patrolKind.value = "route";
  patrolRouteIdx.value = idx;
  patrol = {
    kind: "route",
    t: 0,
    startAngle: 0,
    lookTarget: new THREE.Vector3(0, 0.6, 0),
    returning: false,
  };
}

function startOrbit() {
  if (!camera || !controls) return;
  beginTakeover();
  patrolKind.value = "orbit";
  patrolRouteIdx.value = -1;
  patrol = {
    kind: "orbit",
    t: 0,
    // 从相机当前方位角起步，起步不跳变
    startAngle: Math.atan2(camera.position.z, camera.position.x),
    lookTarget: new THREE.Vector3(0, 0.5, 0),
    returning: false,
  };
}

/** 手动退出：恢复进入巡检前的相机状态 */
function stopPatrol() {
  patrolMode.value = false;
  patrolKind.value = "route";
  patrolRouteIdx.value = -1;
  patrol = null;
  if (camera && controls && prePatrol) {
    controls.enabled = true;
    controls.autoRotate = prePatrol.autoRotate && !pickMode.value;
    camera.position.copy(prePatrol.pos);
    controls.target.copy(prePatrol.target);
    controls.update();
  }
  prePatrol = null;
}

/** 自动结束：阻尼滑回初始视角后，恢复自由操控 */
function finishPatrol() {
  patrol = null;
  if (camera && controls) {
    controls.enabled = true;
    controls.autoRotate = prePatrol?.autoRotate && !pickMode.value;
    camera.position.copy(homePos);
    controls.target.copy(homeTarget);
    controls.update();
  }
  patrolMode.value = false;
  patrolKind.value = "route";
  patrolRouteIdx.value = -1;
  prePatrol = null;
}

function updatePatrol(dt: number) {
  if (!patrol || !camera || !controls) return;

  // 返程阶段：阻尼滑向初始视角，到位后恢复自由操控
  if (patrol.returning) {
    const k = 1 - Math.exp(-dt * PATROL_DAMPING);
    camera.position.lerp(homePos, k);
    patrol.lookTarget.lerp(homeTarget, k);
    camera.lookAt(patrol.lookTarget);
    if (camera.position.distanceTo(homePos) < 0.3) finishPatrol();
    return;
  }

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  if (patrol.kind === "route") {
    const route = routeRuntime[patrolRouteIdx.value];
    if (!route) return;
    const curve = route.curve;
    // 车辆视角：贴街面沿曲线单向匀速前进，视线看向前方一点；到终点自动返程
    patrol.t += (dt * PATROL_SPEED) / curve.getLength();
    if (patrol.t >= 1) {
      patrol.t = 1;
      patrol.returning = true;
    }
    desiredPos
      .copy(curve.getPointAt(patrol.t))
      .add(new THREE.Vector3(0, PATROL_EYE_HEIGHT, 0));
    desiredLook
      .copy(curve.getPointAt(Math.min(patrol.t + 0.04, 1)))
      .add(new THREE.Vector3(0, PATROL_EYE_HEIGHT + 0.1, 0));
  } else {
    // 总览巡检：绕模型匀速环绕一周（从当前方位角起步，起步不跳变）
    patrol.t += (dt * Math.PI * 2) / PATROL_ORBIT_SECONDS;
    const a = patrol.startAngle + patrol.t;
    desiredPos.set(
      Math.cos(a) * PATROL_ORBIT_RADIUS,
      PATROL_ORBIT_HEIGHT,
      Math.sin(a) * PATROL_ORBIT_RADIUS,
    );
    desiredLook.set(0, homeTarget.y, 0);
    if (patrol.t >= Math.PI * 2) patrol.returning = true;
  }

  // 阻尼插值：全程高度连续变化，无突跳
  const k = 1 - Math.exp(-dt * PATROL_DAMPING);
  camera.position.lerp(desiredPos, k);
  patrol.lookTarget.lerp(desiredLook, k);
  camera.lookAt(patrol.lookTarget);
}

let stormTimer = 2.5;
let flashLeft = 0;

/** 雷暴闪电：随机间隔让半球光与天际辉光瞬时爆发（storm 天气专用） */
function updateWeatherFx(dt: number) {
  if (props.weather !== "storm" || !skyUniforms) return;
  const preset = WEATHER_PRESETS.storm;
  stormTimer -= dt;
  if (stormTimer <= 0) {
    stormTimer = 3 + Math.random() * 5; // 每 3~8 秒一道
    flashLeft = 0.18;
  }
  if (flashLeft > 0) {
    flashLeft -= dt;
    const k = Math.max(flashLeft / 0.18, 0);
    hemiLight && (hemiLight.intensity = preset.hemi + 2.6 * k);
    skyUniforms.uGlowStrength.value = preset.glowStrength + 3.2 * k;
  } else {
    // 无闪电时回落到预设值（切换天气后保证状态干净）
    hemiLight && (hemiLight.intensity = preset.hemi);
    skyUniforms.uGlowStrength.value = preset.glowStrength;
  }
}

function buildGround() {
  if (!scene) return;
  grid = new THREE.GridHelper(24, 24, 0x1f7efe, 0x123a5e);
  (grid.material as THREE.Material).opacity = 0.35;
  (grid.material as THREE.Material).transparent = true;
  scene.add(grid);
}

/** 程序化天空盒：天顶深蓝渐变 + 地平线辉光 + 星空闪烁 + 太阳方向光晕（无外部贴图） */
function buildSkybox() {
  if (!scene) return;
  skyUniforms = {
    uTopColor: { value: new THREE.Color(0x04101f) },
    uMidColor: { value: new THREE.Color(0x0a3552) },
    uBottomColor: { value: new THREE.Color(0x062440) },
    uGlowColor: { value: new THREE.Color(0x35c6ff) },
    uSunDir: { value: new THREE.Vector3(6, 12, 8).normalize() },
    uGlowStrength: { value: 1.0 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uGlowStrength;
      uniform float uTime;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        // 三段垂直渐变：地平线 -> 中层 -> 天顶
        vec3 sky = mix(uBottomColor, uMidColor, smoothstep(-0.15, 0.18, h));
        sky = mix(sky, uTopColor, smoothstep(0.15, 0.85, h));
        // 地平线辉光带
        sky += uGlowColor * pow(max(0.0, 1.0 - abs(h + 0.03)), 8.0) * 0.28 * uGlowStrength;
        // 太阳方向光晕（与主光方向一致）
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        sky += uGlowColor * (pow(s, 90.0) * 0.9 + pow(s, 10.0) * 0.10) * uGlowStrength;
        // 程序化星空（仅深夜风格时可见：晴天天空亮度高，星点被冲淡）
        if (h > 0.08) {
          vec2 uv = vec2(atan(d.z, d.x) * 9.545, asin(clamp(h, -1.0, 1.0)) * 36.0);
          vec2 cell = floor(uv);
          float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          if (rnd > 0.985) {
            vec2 f = fract(uv) - 0.5;
            float star = smoothstep(0.18, 0.0, dot(f, f));
            float tw = 0.55 + 0.45 * sin(uTime * 1.6 + rnd * 40.0);
            sky += vec3(0.75, 0.88, 1.0) * star * tw * smoothstep(0.08, 0.4, h) * max(0.0, 1.15 - uGlowStrength);
          }
        }
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), mat);
  scene.add(sky);
}

/** 天气预设：天空盒配色 / 雾 / 光照强度 / 粒子开关 */
const WEATHER_PRESETS: Record<
  Weather,
  {
    top: number;
    mid: number;
    bottom: number;
    glow: number;
    glowStrength: number;
    fog: number;
    fogNear: number;
    fogFar: number;
    hemi: number;
    sun: number;
    rim: number;
    sunColor?: number; // 阳光颜色（晚霞等特殊天气用，缺省白光）
  }
> = {
  sunny: {
    top: 0x2f6fb5,
    mid: 0x86bce4,
    bottom: 0xd6eaf6,
    glow: 0xfff1cf,
    glowStrength: 1.5,
    fog: 0xa9c8de,
    fogNear: 26,
    fogFar: 68,
    hemi: 2.3,
    sun: 2.9,
    rim: 0.7,
  },
  rainy: {
    top: 0x141e29,
    mid: 0x2f3e4c,
    bottom: 0x46525e,
    glow: 0x6f8ea6,
    glowStrength: 0.45,
    fog: 0x2f3e4c,
    fogNear: 13,
    fogFar: 38,
    hemi: 1.0,
    sun: 0.85,
    rim: 0.5,
  },
  snowy: {
    top: 0x9cb3c9,
    mid: 0xc6d6e4,
    bottom: 0xecf2f7,
    glow: 0xffffff,
    glowStrength: 0.55,
    fog: 0xd3deea,
    fogNear: 18,
    fogFar: 48,
    hemi: 2.0,
    sun: 1.5,
    rim: 0.7,
  },
  storm: {
    top: 0x0a1118,
    mid: 0x1c262e,
    bottom: 0x2c3640,
    glow: 0x9fb8cc,
    glowStrength: 0.35,
    fog: 0x1c262e,
    fogNear: 10,
    fogFar: 30,
    hemi: 0.75,
    sun: 0.5,
    rim: 0.4,
  },
  foggy: {
    top: 0x8f9aa3,
    mid: 0xaeb9c2,
    bottom: 0xcfd6dc,
    glow: 0xdfe6ec,
    glowStrength: 0.3,
    fog: 0xaeb9c2,
    fogNear: 2,
    fogFar: 8,
    hemi: 1.5,
    sun: 0.9,
    rim: 0.35,
  },
  dusk: {
    top: 0x2b2f66,
    mid: 0xb06090,
    bottom: 0xff9d5c,
    glow: 0xffc98a,
    glowStrength: 2.2,
    fog: 0xc98a6a,
    fogNear: 22,
    fogFar: 60,
    hemi: 1.5,
    sun: 1.9,
    rim: 0.9,
    sunColor: 0xffa45e,
  },
};

const RAIN_COUNT = 1400;
const SNOW_COUNT = 900;
const PARTICLE_W = 38;
const PARTICLE_H = 26;

function disposeParticles() {
  if (!particleObj || !scene) return;
  scene.remove(particleObj);
  particleObj.traverse((o) => {
    const l = o as THREE.LineSegments & THREE.Points;
    l.geometry?.dispose?.();
    const m = l.material as THREE.Material | undefined;
    if (m?.dispose) {
      const map = (m as unknown as Record<string, unknown>).map as
        | THREE.Texture
        | undefined;
      map?.dispose();
      m.dispose();
    }
  });
  particleObj = null;
  particleData = null;
}

/** 柔和圆点贴图（雪花用，Canvas 生成，无外部资源） */
function makeFlakeTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 雨丝（线段）或雪花（点云）：在场景四周的盒子内循环下落 */
function buildParticles(kind: "rain" | "snow") {
  if (!scene) return;
  disposeParticles();
  const count = kind === "rain" ? RAIN_COUNT : SNOW_COUNT;
  const speeds: number[] = [];
  const seeds: number[] = [];

  if (kind === "rain") {
    // 每滴雨两个顶点构成短竖线
    const pos = new Float32Array(count * 6);
    const dropLen = 0.42;
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * PARTICLE_W;
      const y = Math.random() * PARTICLE_H;
      const z = (Math.random() - 0.5) * PARTICLE_W;
      pos.set([x, y, z, x, y - dropLen, z], i * 6);
      speeds.push(16 + Math.random() * 10);
      seeds.push(dropLen);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xa9c2d8,
      transparent: true,
      opacity: 0.42,
    });
    particleObj = new THREE.LineSegments(geo, mat);
    particleData = { type: "rain", speeds, seeds, dropLen };
  } else {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos.set(
        [
          (Math.random() - 0.5) * PARTICLE_W,
          Math.random() * PARTICLE_H,
          (Math.random() - 0.5) * PARTICLE_W,
        ],
        i * 3,
      );
      speeds.push(0.9 + Math.random() * 1.3);
      seeds.push(Math.random() * Math.PI * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.32,
      map: makeFlakeTexture(),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      sizeAttenuation: true,
    });
    particleObj = new THREE.Points(geo, mat);
    particleData = { type: "snow", speeds, seeds };
  }
  scene.add(particleObj);
}

function updateParticles(dt: number, elapsed: number) {
  if (!particleObj || !particleData) return;
  const attr = (
    particleObj as THREE.LineSegments & THREE.Points
  ).geometry.getAttribute("position") as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  const { type, speeds, seeds } = particleData;
  if (type === "rain") {
    const len = particleData.dropLen!;
    for (let i = 0; i < speeds.length; i++) {
      const i6 = i * 6;
      let y = arr[i6 + 1] - speeds[i] * dt;
      if (y < 0) y += PARTICLE_H;
      arr[i6 + 1] = y; // 上端点 Y
      arr[i6 + 4] = y - len; // 下端点 Y
    }
  } else {
    for (let i = 0; i < speeds.length; i++) {
      const i3 = i * 3;
      let y = arr[i3 + 1] - speeds[i] * dt;
      if (y < 0) y += PARTICLE_H;
      arr[i3 + 1] = y;
      arr[i3] += Math.sin(elapsed * 1.1 + seeds[i]) * dt * 0.55; // 横向飘摆
    }
  }
  attr.needsUpdate = true;
}

/** 应用天气：天空盒配色 / 雾 / 光照 / 粒子一键切换 */
function applyWeather() {
  if (!skyUniforms || !scene) return;
  const p = WEATHER_PRESETS[props.weather];
  (skyUniforms.uTopColor.value as THREE.Color).set(p.top);
  (skyUniforms.uMidColor.value as THREE.Color).set(p.mid);
  (skyUniforms.uBottomColor.value as THREE.Color).set(p.bottom);
  (skyUniforms.uGlowColor.value as THREE.Color).set(p.glow);
  skyUniforms.uGlowStrength.value = p.glowStrength;
  if (scene.fog) {
    (scene.fog as THREE.Fog).color.set(p.fog);
    (scene.fog as THREE.Fog).near = p.fogNear;
    (scene.fog as THREE.Fog).far = p.fogFar;
  }
  hemiLight && (hemiLight.intensity = p.hemi);
  sunLight && (sunLight.intensity = p.sun);
  sunLight && sunLight.color.set(p.sunColor ?? 0xffffff);
  rimLight && (rimLight.intensity = p.rim);
  if (props.weather === "rainy" || props.weather === "storm") buildParticles("rain");
  else if (props.weather === "snowy") buildParticles("snow");
  else disposeParticles();
}

watch(
  () => props.weather,
  () => {
    if (scene) applyWeather();
  },
);

function initEngine() {
  const canvas = canvasRef.value!;
  const wrap = wrapRef.value!;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // CSS2D 标注层：复用模板中的 .sg-labels 容器
  labelRenderer = new CSS2DRenderer({ element: labelRef.value! });
  labelRenderer.setSize(wrap.clientWidth, wrap.clientHeight);

  scene = new THREE.Scene();
  // 雾色与天空盒中层一致，远景自然融入
  scene.fog = new THREE.Fog(0x0a3552, 20, 52);
  clock = new THREE.Timer();

  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(7, 6, 7);

  hemiLight = new THREE.HemisphereLight(0xbfd8ff, 0x0a1e2e, 1.6);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
  sunLight.position.set(6, 12, 8);
  scene.add(sunLight);
  rimLight = new THREE.DirectionalLight(0x35c6ff, 1.2);
  rimLight.position.set(-8, 5, -6);
  scene.add(rimLight);

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  // 取点模式下暂停自动旋转，否则双击采集时场景一直在转，没法对准街道
  controls.autoRotate = props.autoRotate && !pickMode.value;
  controls.autoRotateSpeed = 0.53; // 自动旋转为原速（1.6）的 1/3，缓慢巡航
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 2;

  buildGround();
  buildSkybox();
  applyWeather();
  resizeOb = new ResizeObserver(onResize);
  resizeOb.observe(wrap);
  onResize();

  const loop = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    clock?.update();
    const dt = Math.min(clock?.getDelta() ?? 0, 0.05);
    controls?.update();
    if (skyUniforms && clock) skyUniforms.uTime.value = clock.getElapsed();
    updateParticles(dt, clock?.getElapsed() ?? 0);
    updateRoutes(dt);
    updatePatrol(dt);
    updateWeatherFx(dt);
    if (renderer && scene && camera) renderer.render(scene, camera);
    if (labelRenderer && scene && camera) labelRenderer.render(scene, camera);
  };
  loop();
}

function onResize() {
  const wrap = wrapRef.value;
  if (!wrap || !renderer || !camera) return;
  const w = wrap.clientWidth || 1;
  const h = wrap.clientHeight || 1;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  labelRenderer?.setSize(w, h);
}

function loadModel(src: string) {
  if (patrolMode.value) stopPatrol(); // 模型切换时退出巡检，避免相机被旧路线数据接管
  disposeModel();
  error.value = "";
  loading.value = true;
  progress.value = 0;
  // DRACO 解码器：模型经 gltf-transform draco 压缩（体积 -80%），解码器来自
  // public/draco/（构建时从 node_modules/three 拷贝，零外部依赖）；
  // 未压缩的 glb 不受影响——DRACOLoader 只在几何体带 draco 扩展时才介入
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
  }
  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  loader.load(
    src,
    (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      scene?.add(model);
      fitModel(model);
      loading.value = false;
    },
    (evt) => {
      if (evt.total)
        progress.value = Math.round((evt.loaded / evt.total) * 100);
    },
    () => {
      if (disposed) return;
      loading.value = false;
      error.value = "模型加载失败，请检查 src/assets/models/ 下的模型文件";
    },
  );
}

watch(
  () => props.src,
  (src) => {
    if (src) loadModel(src);
  },
);

// —— 取点调试工具（URL 带 ?pick=1 时启用）：双击模型 → 射线求交 → 换算包围盒分数坐标，
//    用于为街道路线采集贴合街道的转折点。线上不带参数时完全不生效。——
const pickMode = ref(false);
const pickedPoints = ref<[number, number, number][]>([]);
const copied = ref(false);
let raycaster: THREE.Raycaster | null = null;

// —— 全屏模式：模型模块固定铺满视口，页面其他元素全部被覆盖（Esc 或按钮退出）——
const fsMode = ref(false);
function toggleFullscreen() {
  fsMode.value = !fsMode.value;
}
function onFsKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && fsMode.value) fsMode.value = false;
}

function pickPoint(ev: MouseEvent) {
  const wrap = wrapRef.value;
  if (!wrap || !camera || !model || !lastBox) return;
  const rect = wrap.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((ev.clientX - rect.left) / rect.width) * 2 - 1,
    -((ev.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster ??= new THREE.Raycaster();
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObject(model, true);
  if (!hits.length) return;
  const size = lastBox.getSize(new THREE.Vector3());
  // 世界坐标 → 模型局部 → 包围盒分数（与点位标注换算互为逆运算）
  const local = hits[0].point
    .clone()
    .sub(model.position)
    .divideScalar(lastScale);
  pickedPoints.value.push([
    (local.x - lastBox.min.x) / size.x,
    (local.y - lastBox.min.y) / size.y,
    (local.z - lastBox.min.z) / size.z,
  ]);
}

function copyPicked() {
  const text = pickedPoints.value
    .map((p) => `      [${p.map((n) => Number(n.toFixed(3))).join(", ")}],`)
    .join("\n");
  navigator.clipboard?.writeText(text).then(() => {
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  });
}

onMounted(() => {
  pickMode.value = new URLSearchParams(window.location.search).has("pick");
  if (pickMode.value) canvasRef.value?.addEventListener("dblclick", pickPoint);
  window.addEventListener("keydown", onFsKeydown);
  initEngine();
  loadModel(props.src);
});

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(rafId);
  window.removeEventListener("keydown", onFsKeydown);
  resizeOb?.disconnect();
  controls?.dispose();
  disposeParticles();
  disposeModel();
  grid?.geometry.dispose();
  (grid?.material as THREE.Material | undefined)?.dispose();
  sky?.geometry.dispose();
  (sky?.material as THREE.Material | undefined)?.dispose();
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
  scene = null;
  camera = null;
  controls = null;
  grid = null;
  dracoLoader?.dispose();
  dracoLoader = null;
});
</script>

<style scoped lang="scss">
.scene-glb {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  // 全屏模式：固定铺满视口，页面其他元素全部被盖住，只剩模型模块
  &.sg-fs-on {
    position: fixed;
    inset: 0;
    z-index: 2000;
    border-radius: 0;
    background: #04101f;
  }
  .sg-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .sg-labels {
    position: absolute;
    inset: 0;
    z-index: 2;
    overflow: hidden;
    pointer-events: none;
  }
  .sg-mask {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: rgba(4, 18, 32, 0.72);
    .sg-loader {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      .sl-rings {
        position: relative;
        width: 92px;
        height: 92px;
        .sl-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 3px solid transparent;
          border-top-color: #35c6ff;
          border-right-color: #35c6ff;
          animation: sl-spin 1.1s linear infinite;
        }
        .sl-ring2 {
          inset: 9px;
          border-top-color: rgba(53, 198, 255, 0.35);
          border-right-color: transparent;
          animation: sl-spin 1.6s linear infinite reverse;
        }
        .sl-core {
          position: absolute;
          inset: 22px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 15px;
          font-weight: 700;
          color: #7fd6ff;
          letter-spacing: 1px;
          background: radial-gradient(circle, rgba(53, 198, 255, 0.18), rgba(4, 18, 32, 0.1) 70%);
          animation: sl-pulse 1.6s ease-in-out infinite;
        }
      }
      .sl-title {
        font-size: 13px;
        color: #cfe9ff;
        letter-spacing: 1px;
      }
      .sl-bar {
        width: 260px;
        height: 6px;
        border-radius: 3px;
        overflow: hidden;
        background: rgba(0, 136, 240, 0.15);
        border: 1px solid rgba(0, 136, 240, 0.4);
        .sl-fill {
          height: 100%;
          background: linear-gradient(90deg, #0088f0, #35c6ff 60%, #8fe3ff);
          box-shadow: 0 0 10px rgba(53, 198, 255, 0.8);
          transition: width 0.25s;
        }
      }
      .sl-meta {
        display: flex;
        justify-content: space-between;
        width: 260px;
        font-size: 11px;
        font-family: Consolas, monospace;
        .sl-pct {
          color: #35c6ff;
        }
        .sl-tip {
          color: rgba(159, 212, 255, 0.65);
        }
      }
    }
    @keyframes sl-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes sl-pulse {
      50% {
        transform: scale(0.92);
        opacity: 0.75;
      }
    }
  }
  .sg-text {
    font-size: 12px;
    color: #9fd4ff;
    letter-spacing: 1px;
  }
  .sg-hint {
    position: absolute;
    right: 10px;
    bottom: 8px;
    z-index: 1;
    font-size: 11px;
    color: rgba(159, 212, 255, 0.5);
    pointer-events: none;
  }
  .sg-patrol {
    position: absolute;
    top: 44px; /* 下移避开页面上方的模型/天气下拉工具栏 */
    right: 10px;
    z-index: 30;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    .sgp-col {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .sgp-btn {
      font-size: 12px;
      padding: 4px 12px;
      cursor: pointer;
      font-family: inherit;
      background: rgba(4, 18, 28, 0.85);
      color: #7fd6ff;
      border: 1px solid rgba(53, 198, 255, 0.45);
      border-radius: 5px;
      &.active {
        color: #ffd04b;
        border-color: rgba(255, 208, 75, 0.55);
      }
    }
    .sgp-menu {
      margin-top: 6px;
      background: rgba(4, 18, 28, 0.92);
      border: 1px solid rgba(53, 198, 255, 0.4);
      border-radius: 6px;
      padding: 4px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 140px;
    }
    .sgp-item {
      font-size: 12px;
      text-align: left;
      padding: 5px 10px;
      cursor: pointer;
      font-family: inherit;
      background: transparent;
      color: #cfe9ff;
      border: 1px solid transparent;
      border-radius: 4px;
      &:hover {
        background: rgba(53, 198, 255, 0.12);
      }
      &.active {
        color: #ffd04b;
      }
      &.sgp-exit {
        color: #ff9b9b;
        border-color: rgba(255, 155, 155, 0.4);
      }
    }
  }
  .sg-picker {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 30;
    background: rgba(4, 18, 28, 0.88);
    border: 1px solid rgba(53, 198, 255, 0.4);
    border-radius: 6px;
    padding: 8px 10px;
    max-width: 250px;
    max-height: 55%;
    overflow: auto;
    .sp-head {
      color: #7fd6ff;
      font-size: 12px;
      margin-bottom: 6px;
    }
    .sp-list {
      margin: 0 0 6px 16px;
      padding: 0;
      color: #cfe9ff;
      font-size: 11px;
      font-family: Consolas, monospace;
      li {
        line-height: 1.5;
      }
    }
    .sp-actions {
      display: flex;
      gap: 6px;
    }
    .sp-btn {
      font-size: 11px;
      padding: 2px 8px;
      cursor: pointer;
      background: rgba(53, 198, 255, 0.12);
      color: #7fd6ff;
      border: 1px solid rgba(53, 198, 255, 0.4);
      border-radius: 4px;
    }
  }
}
</style>

<style lang="scss">
/* 点位标注元素由 CSS2DRenderer 动态创建，无法携带 scoped 属性，用组件根类名限定作用域 */
.scene-glb {
  .glb-cam {
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: auto;
    cursor: pointer;
    .gc-badge {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: rgba(6, 42, 71, 0.92);
      border: 1.5px solid #ffd04b;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 15px;
      transition:
        transform 0.15s,
        box-shadow 0.15s;
    }
    .gc-name {
      margin-top: 3px;
      font-size: 11px;
      color: #ffd04b;
      text-shadow: 0 1px 2px rgba(2, 10, 16, 0.9);
      white-space: nowrap;
    }
    &:hover .gc-badge {
      transform: scale(1.15);
      box-shadow: 0 0 10px rgba(255, 208, 75, 0.5);
    }
  }
  .glb-marker {
    display: flex;
    align-items: center;
    gap: 6px;
    pointer-events: auto;
    cursor: pointer;
    .gm-pulse {
      position: relative;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      border-radius: 50%;
      background: rgba(53, 198, 255, 0.9);
      border: 1px solid #d5f2ff;
      box-shadow: 0 0 10px rgba(53, 198, 255, 0.8);
      &::after {
        content: "";
        position: absolute;
        inset: -6px;
        border-radius: 50%;
        border: 1px solid rgba(53, 198, 255, 0.7);
        animation: gm-ping 1.8s ease-out infinite;
      }
    }
    .gm-label {
      padding: 3px 10px;
      font-size: 12px;
      letter-spacing: 1px;
      white-space: nowrap;
      color: #d5f2ff;
      background: rgba(6, 42, 71, 0.85);
      border: 1px solid rgba(0, 136, 240, 0.55);
      border-radius: 4px;
      box-shadow: 0 2px 10px rgba(0, 20, 40, 0.5);
      backdrop-filter: blur(3px);
      transition: all 0.2s;
    }
    &:hover .gm-label {
      color: #fff;
      background: rgba(0, 90, 160, 0.95);
      border-color: #35c6ff;
      box-shadow: 0 0 14px rgba(53, 198, 255, 0.6);
    }
  }
}
@keyframes gm-ping {
  0% {
    transform: scale(0.6);
    opacity: 1;
  }
  80%,
  100% {
    transform: scale(2);
    opacity: 0;
  }
}
</style>
