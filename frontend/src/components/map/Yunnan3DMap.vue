<template>
  <div class="yunnan-3d">
    <div ref="mapRef" class="ym-container"></div>
    <!-- 视角工具：保存当前机位为初始视角 -->
    <div class="ym-view-btn" title="保存当前视角为初始视角" @click="saveView">
      <camera-outlined />
      <span>保存视角</span>
    </div>
    <!-- 巡航旋转动画开关 -->
    <div
      class="ym-view-btn"
      :class="{ active: autoRotating }"
      :title="autoRotating ? '暂停旋转动画' : '开启旋转动画'"
      @click="toggleRotate"
    >
      <pause-circle-outlined v-if="autoRotating" />
      <play-circle-outlined v-else />
      <span>{{ autoRotating ? "暂停旋转" : "开启旋转" }}</span>
    </div>
    <!-- 州市/口岸 DOM 标注层（每帧投影，拖动零漂移） -->
    <div ref="labelRef" class="ym-labels">
      <div
        v-for="r in regionLabels"
        :key="r.name"
        class="ym-region-label"
        :data-name="r.name"
      >
        {{ r.name }}
      </div>
      <div
        v-for="m in markerViews"
        :key="m.name"
        class="ym-marker"
        @click="onMarkerClick(m)"
      >
        <span class="yp-pulse" :style="{ background: m.color }"></span>
        <span class="yp-label">{{ m.name }} {{ m.total }}台</span>
      </div>
    </div>
    <!-- 悬浮数据卡 -->
    <div
      v-if="hoverInfo"
      class="ym-tip"
      :style="{ left: tipPos.x + 'px', top: tipPos.y + 'px' }"
    >
      <div class="yt-name">
        {{ hoverInfo.name
        }}<span class="yt-city">{{ hoverInfo.realCity }}</span>
      </div>
      <div class="yt-row">
        设备合计 <b>{{ hoverInfo.total }}</b> 台
      </div>
      <div class="yt-row">
        <span class="c-run">运行 {{ hoverInfo.RUNNING || 0 }}</span>
        <span class="c-idle">待机 {{ hoverInfo.IDLE || 0 }}</span>
        <span class="c-fault">故障 {{ hoverInfo.FAULT || 0 }}</span>
        <span class="c-off">停机 {{ hoverInfo.OFF || 0 }}</span>
      </div>
      <div class="yt-hint">点击查看设备明细</div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 云南省 3D 设备分布：Three.js GeoJSON 挤出（零 echarts-gl 依赖）
// - 州市区块高度按设备密度联动；边界描边
// - 口岸标点 DOM 投影（每帧重算，拖动零漂移），点击选中、悬停数据卡
// - 深色科技底（渐变背景 + 雾）
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import * as THREE from "three";
import {
  CameraOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined
} from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import yunnanJson from "@/assets/geo/yunnan.json";
import portsData from "@/assets/geo/ports.json";

const props = withDefaults(
  defineProps<{
    /** 口岸名 -> 四态设备数（父组件轮询更新） */
    stats?: Record<string, Record<string, number>>;
  }>(),
  { stats: () => ({}) },
);

const emit = defineEmits<{ (e: "select", portName: string): void }>();

const MAIN_PORT = "XSMG";
const STATUS_KEYS = ["RUNNING", "IDLE", "FAULT", "OFF"] as const;

// 口岸 -> 所在州市（备用映射，供 tooltip/联动扩展使用）

const mapRef = ref<HTMLDivElement>();
const labelRef = ref<HTMLDivElement>();

/** 州市名列表（DOM 标注节点由 buildLabelAnchors 按名收集并投影） */
const regionLabels = (yunnanJson as any).features.map((f: any) => ({
  name: f.properties.name as string,
}));

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let rafId = 0;
let resizeOb: ResizeObserver | null = null;
let disposed = false;
const regionMeshes: THREE.Mesh[] = [];
const edgeLines: THREE.LineSegments[] = [];
const labelAnchors: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
const pinMeshes: { mesh: THREE.Mesh; name: string }[] = [];
// 柱体/命中球/标注锚点的可更新引用（stats 轮询后同步高度）
const pinVisuals: { bar: THREE.Mesh; hit: THREE.Mesh; name: string }[] = [];
const markerAnchorRefs: {
  anchor: { el: HTMLElement; pos: THREE.Vector3 };
  name: string;
}[] = [];

// —— 柱高映射：按口岸设备总数在数据区间内归一化（最小→最矮，最大→最高），
//    数值接近时也能拉开视觉差异；全部相等时统一取中值 ——
const PIN_MIN_H = 0.35;
const PIN_MAX_H = 1.8;
const PIN_UNIT_H = 1; // 柱体几何按单位高构建，实际高度用 scale.y 控制

function barHeightsOf(views: MarkerView[]): Record<string, number> {
  const totals = views.map((v) => v.total);
  const minT = Math.min(...totals);
  const maxT = Math.max(...totals);
  const mid = (PIN_MIN_H + PIN_MAX_H) / 2;
  const map: Record<string, number> = {};
  for (const v of views) {
    map[v.name] =
      maxT - minT < 1
        ? mid
        : PIN_MIN_H +
          ((v.total - minT) / (maxT - minT)) * (PIN_MAX_H - PIN_MIN_H);
  }
  return map;
}

const hoverInfo = ref<any>(null);
const tipPos = ref({ x: 0, y: 0 });

interface MarkerView {
  name: string;
  code: string;
  realCity: string;
  total: number;
  color: string;
  RUNNING?: number;
  IDLE?: number;
  FAULT?: number;
  OFF?: number;
  lon: number;
  lat: number;
}

/** 每个口岸的实时视图数据（stats 驱动） */
const markerViews = computed<MarkerView[]>(() =>
  (portsData as any[]).map((p) => {
    const st = props.stats[p.name] || {};
    const total = STATUS_KEYS.reduce((s, k) => s + Number(st[k] || 0), 0);
    const fault = Number(st.FAULT || 0);
    return {
      name: p.name,
      code: p.code,
      realCity: p.realCity,
      total,
      RUNNING: Number(st.RUNNING || 0),
      IDLE: Number(st.IDLE || 0),
      FAULT: fault,
      OFF: Number(st.OFF || 0),
      color:
        fault > 0 ? "#e5484d" : p.code === MAIN_PORT ? "#ffd04b" : "#35c6ff",
      lon: p.lon,
      lat: p.lat,
    };
  }),
);

/** 州市统一挤出高度（平齐） */
const REGION_H = 0.5;

/** 经纬度 -> 地图平面坐标（等距圆柱近似，整体适配到约 9 单位宽） */
function makeProjector(features: any[]) {
  let minLng = Infinity,
    maxLng = -Infinity,
    minLat = Infinity,
    maxLat = -Infinity;
  for (const f of features) {
    const polys =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates]
        : f.geometry.coordinates;
    for (const poly of polys) {
      for (const pt of poly[0]) {
        minLng = Math.min(minLng, pt[0]);
        maxLng = Math.max(maxLng, pt[0]);
        minLat = Math.min(minLat, pt[1]);
        maxLat = Math.max(maxLat, pt[1]);
      }
    }
  }
  const width = 9;
  const kx = width / (maxLng - minLng);
  const ky = kx * 1.05; // 纬度方向略放大保持观感
  const cx = (minLng + maxLng) / 2;
  const cy = (minLat + maxLat) / 2;
  return (lng: number, lat: number): [number, number] => [
    (lng - cx) * kx,
    (lat - cy) * ky,
  ];
}

/** GeoJSON -> 挤出 mesh + 顶面描边 */
function buildRegions(project: (lng: number, lat: number) => [number, number]) {
  const features = (yunnanJson as any).features;
  const group = new THREE.Group();

  for (const f of features) {
    const name = f.properties.name;
    const height = REGION_H;
    const polys =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates]
        : f.geometry.coordinates;

    for (const poly of polys) {
      const shape = new THREE.Shape();
      const outline = poly[0];
      outline.forEach((pt: number[], i: number) => {
        const [x, y] = project(pt[0], pt[1]);
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      });
      shape.closePath();
      for (let h = 1; h < poly.length; h++) {
        const hole = new THREE.Path();
        poly[h].forEach((pt: number[], i: number) => {
          const [x, y] = project(pt[0], pt[1]);
          if (i === 0) hole.moveTo(x, y);
          else hole.lineTo(x, y);
        });
        hole.closePath();
        shape.holes.push(hole);
      }

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
      });
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color: "#123f6b" }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.city = name;
      group.add(mesh);
      regionMeshes.push(mesh);

      // 顶面描边
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 1),
        new THREE.LineBasicMaterial({
          color: "#35c6ff",
          transparent: true,
          opacity: 0.55,
        }),
      );
      edge.rotation.x = -Math.PI / 2;
      group.add(edge);
      edgeLines.push(edge);
    }
  }
  return group;
}

/** 口岸标点：立柱 pin（raycaster 命中体），柱高随设备总数线性变化
 *  注意：区域 mesh 以 rotation.x=-π/2 从 shape 平面转到世界系，
 *  shape 的 Y 轴翻转为世界 -Z，因此锚点 z 必须取 -project()[1]，与几何保持一致。
 */
function buildPins(project: (lng: number, lat: number) => [number, number]) {
  const group = new THREE.Group();
  const views = markerViews.value;
  const hMap = barHeightsOf(views);
  for (const m of views) {
    const [x, sy] = project(m.lon, m.lat);
    const z = -sy;
    // 柱底落在区块顶面：中心 = 区块高度 + 柱高一半（柱高随数值变化）
    const h = hMap[m.name] ?? PIN_MIN_H;
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, PIN_UNIT_H, 12),
      new THREE.MeshBasicMaterial({ color: m.color }),
    );
    pin.scale.y = h;
    pin.position.set(x, REGION_H + h / 2, z);
    pin.userData.port = m.name;
    group.add(pin);
    pinMeshes.push({ mesh: pin, name: m.name });

    // 命中放大球（跟随柱顶，便于点击）
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(x, REGION_H + h + 0.25, z);
    hit.userData.port = m.name;
    group.add(hit);
    pinMeshes.push({ mesh: hit, name: m.name });
    pinVisuals.push({ bar: pin, hit, name: m.name });
  }
  return group;
}

/** 标注锚点：州市名 + 口岸标（DOM 每帧投影） */
function buildLabelAnchors(
  project: (lng: number, lat: number) => [number, number],
) {
  const anchors: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
  for (const f of (yunnanJson as any).features) {
    const c = f.properties.center || f.properties.centroid;
    if (!c) continue;
    const [x, sy] = project(c[0], c[1]);
    const el = labelRef.value?.querySelector(
      `[data-name="${f.properties.name}"]`,
    ) as HTMLElement | null;
    if (el)
      anchors.push({ el, pos: new THREE.Vector3(x, REGION_H + 0.15, -sy) });
  }
  const views = markerViews.value;
  const hMap = barHeightsOf(views);
  views.forEach((m, idx) => {
    const [x, sy] = project(m.lon, m.lat);
    const el = labelRef.value?.querySelectorAll(".ym-marker")[
      idx
    ] as HTMLElement | null;
    if (el) {
      const h = hMap[m.name] ?? PIN_MIN_H;
      const anchor = {
        el,
        pos: new THREE.Vector3(x, REGION_H + h + 0.35, -sy),
      };
      anchors.push(anchor);
      markerAnchorRefs.push({ anchor, name: m.name });
    }
  });
  return anchors;
}

let project: (lng: number, lat: number) => [number, number];
let raycaster: THREE.Raycaster | null = null;

// 视角持久化：拖拽/缩放到满意角度后点「保存视角」，作为以后每次进入的初始机位
const VIEW_STORAGE = "yunnan3d-view";
const DEFAULT_VIEW = {
  position: [0.615, 7.333, 6.723],
  target: [0.217, 0.396, 1.085],
};

function saveView() {
  if (!camera || !controls) return;
  const round = (n: number) => Number(n.toFixed(3));
  const view = {
    position: camera.position.toArray().map(round),
    target: controls.target.toArray().map(round),
  };
  localStorage.setItem(VIEW_STORAGE, JSON.stringify(view));
  message.success(
    `初始视角已保存：position [${view.position}] / target [${view.target}]`,
  );
}

/** 巡航旋转开关（右上角按钮切换动画状态） */
const autoRotating = ref(true);

function toggleRotate() {
  autoRotating.value = !autoRotating.value;
  if (controls) controls.autoRotate = autoRotating.value;
}

function initEngine() {
  const wrap = mapRef.value!;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  wrap.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color("#062038");
  scene.fog = new THREE.Fog("#062038", 30, 60);

  camera = new THREE.PerspectiveCamera(
    42,
    wrap.clientWidth / wrap.clientHeight,
    0.1,
    200,
  );
  camera.position.set(...(DEFAULT_VIEW.position as [number, number, number]));

  scene.add(new THREE.AmbientLight(0xbfd8ff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.0);
  sun.position.set(6, 14, 8);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x35c6ff, 0.5);
  rim.position.set(-9, 6, -7);
  scene.add(rim);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = autoRotating.value; // 缓慢巡航旋转
  controls.autoRotateSpeed = 0.8;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minDistance = 6;
  controls.maxDistance = 45;
  controls.target.set(...(DEFAULT_VIEW.target as [number, number, number]));

  // 应用用户保存过的初始视角（localStorage），覆盖默认机位
  try {
    const saved = localStorage.getItem(VIEW_STORAGE);
    if (saved) {
      const v = JSON.parse(saved);
      if (v.position) camera.position.fromArray(v.position);
      if (v.target) controls.target.fromArray(v.target);
    }
  } catch {
    /* 损坏数据忽略，走默认机位 */
  }

  const features = (yunnanJson as any).features;
  project = makeProjector(features);

  const regions = buildRegions(project);
  scene.add(regions);
  scene.add(buildPins(project));

  // 标注锚点（DOM 引用延迟到挂载后收集）
  labelAnchors.push(...buildLabelAnchors(project));

  raycaster = new THREE.Raycaster();

  // 交互：拖动/悬停
  const dom = renderer.domElement;
  dom.addEventListener("pointermove", onPointerMove);

  resizeOb = new ResizeObserver(onResize);
  resizeOb.observe(wrap);
  onResize();

  const loop = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    controls?.update();
    if (renderer && scene && camera) renderer.render(scene, camera);
    updateLabelPositions();
  };
  loop();
}

function onResize() {
  const wrap = mapRef.value;
  if (!wrap || !renderer || !camera) return;
  const w = wrap.clientWidth || 1;
  const h = wrap.clientHeight || 1;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  // 第三参数不能为 false：全屏切换时容器尺寸变化，canvas 的 CSS 尺寸必须同步更新，
  // 否则缓冲区变了显示尺寸没变 → 看起来"没有重新渲染"
  renderer.setSize(w, h);
}

/** 每帧把 DOM 标注投影到当前相机（拖动零漂移的关键），并 clamp 防出界 */
function updateLabelPositions() {
  if (!camera || !mapRef.value) return;
  const w = mapRef.value.clientWidth;
  const h = mapRef.value.clientHeight;
  const v = new THREE.Vector3();
  for (const a of labelAnchors) {
    v.copy(a.pos).project(camera);
    const behind = v.z > 1;
    let x = (v.x * 0.5 + 0.5) * w;
    let y = (-v.y * 0.5 + 0.5) * h;
    // 标签以中心对齐，clamp 到容器内保证始终可见
    x = Math.max(55, Math.min(w - 55, x));
    y = Math.max(16, Math.min(h - 16, y));
    a.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -115%)`;
    a.el.style.display = behind ? "none" : "";
  }
}

let hoverName = "";
function onPointerMove(e: PointerEvent) {
  if (!raycaster || !camera || !renderer) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const nd = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(nd, camera);
  const hits = raycaster.intersectObjects(
    pinMeshes.map((p) => p.mesh),
    false,
  );
  if (hits.length) {
    const name = hits[0].object.userData.port;
    if (name !== hoverName) {
      hoverName = name;
      hoverInfo.value = { ...markerViews.value.find((m) => m.name === name) };
    }
    tipPos.value = {
      x: e.clientX - rect.left + 14,
      y: e.clientY - rect.top + 10,
    };
    renderer.domElement.style.cursor = "pointer";
  } else {
    hoverName = "";
    hoverInfo.value = null;
    renderer.domElement.style.cursor = pickingCursor(e);
  }
}

/** 拾取模式光标（外层组件可通过 setPicking 控制） */
let picking = false;
function setPicking(v: boolean) {
  picking = v;
}
function pickingCursor(_e: PointerEvent) {
  return picking ? "crosshair" : "default";
}

function onMarkerClick(m: MarkerView) {
  if (picking) return;
  emit("select", m.name);
}

onMounted(() => {
  initEngine();
});

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(rafId);
  resizeOb?.disconnect();
  controls?.dispose();
  for (const m of regionMeshes) {
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  for (const l of edgeLines) {
    l.geometry.dispose();
    (l.material as THREE.Material).dispose();
  }
  for (const p of pinMeshes) {
    p.mesh.geometry.dispose();
    (p.mesh.material as THREE.Material).dispose();
  }
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
  scene = null;
  camera = null;
  controls = null;
});

defineExpose({ setPicking });

/** stats 轮询更新后：柱高 / 命中球 / 标注锚点跟随数值实时变化 */
watch(markerViews, (views) => {
  const hMap = barHeightsOf(views);
  for (const v of pinVisuals) {
    const h = hMap[v.name] ?? PIN_MIN_H;
    v.bar.scale.y = h;
    v.bar.position.y = REGION_H + h / 2;
    v.hit.position.y = REGION_H + h + 0.25;
  }
  for (const r of markerAnchorRefs) {
    const h = hMap[r.name] ?? PIN_MIN_H;
    r.anchor.pos.y = REGION_H + h + 0.35;
  }
});
</script>

<style scoped lang="scss">
.yunnan-3d {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  background:
    radial-gradient(
      120% 100% at 50% 20%,
      rgba(0, 90, 160, 0.25),
      transparent 60%
    ),
    linear-gradient(165deg, #062038 0%, #041a2e 60%, #03121f 100%);
  .ym-container {
    width: 100%;
    height: 100%;
  }
  .ym-labels {
    position: absolute;
    inset: 0;
    z-index: 3;
    overflow: hidden;
    pointer-events: none;
    .ym-region-label {
      position: absolute;
      left: 0;
      top: 0;
      font-size: 10px;
      letter-spacing: 1px;
      color: rgba(207, 233, 255, 0.6);
      text-shadow: 0 0 4px rgba(6, 32, 56, 0.9);
      white-space: nowrap;
    }
    .ym-marker {
      position: absolute;
      left: 0;
      top: 0;
      display: flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      .yp-pulse {
        width: 10px;
        height: 10px;
        flex-shrink: 0;
        border-radius: 50%;
        border: 1px solid #d5f2ff;
        box-shadow: 0 0 8px rgba(53, 198, 255, 0.8);
      }
      .yp-label {
        padding: 2px 8px;
        font-size: 11px;
        color: #d5f2ff;
        background: rgba(6, 42, 71, 0.82);
        border: 1px solid rgba(0, 136, 240, 0.5);
        border-radius: 3px;
        white-space: nowrap;
        transition: all 0.15s;
      }
      &:hover .yp-label {
        color: #fff;
        border-color: #35c6ff;
        background: rgba(0, 90, 160, 0.95);
      }
    }
  }
  .ym-view-btn {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border-radius: 14px;
    cursor: pointer;
    font-size: 12px;
    color: #9fd4ff;
    background: rgba(6, 42, 71, 0.85);
    border: 1px solid rgba(0, 136, 240, 0.45);
    transition: all 0.2s;
    &:hover {
      color: #fff;
      border-color: #35c6ff;
      background: rgba(0, 90, 160, 0.9);
    }
  }
  .ym-tip {
    position: absolute;
    z-index: 5;
    min-width: 170px;
    padding: 10px 12px;
    border-radius: 6px;
    font-size: 12px;
    color: #d5f2ff;
    background: rgba(4, 22, 40, 0.94);
    border: 1px solid rgba(0, 136, 240, 0.55);
    box-shadow: 0 6px 22px rgba(0, 10, 25, 0.6);
    pointer-events: none;
    .yt-name {
      font-size: 13px;
      font-weight: 600;
      color: #fff;
      margin-bottom: 6px;
      .yt-city {
        margin-left: 8px;
        font-size: 11px;
        font-weight: 400;
        color: rgba(159, 212, 255, 0.6);
      }
    }
    .yt-row {
      display: flex;
      gap: 10px;
      line-height: 1.7;
      b {
        color: #ffd04b;
      }
      .c-run {
        color: #52c41a;
      }
      .c-idle {
        color: #35c6ff;
      }
      .c-fault {
        color: #e5484d;
      }
      .c-off {
        color: #8a94a2;
      }
    }
    .yt-hint {
      margin-top: 4px;
      font-size: 11px;
      color: rgba(159, 212, 255, 0.5);
    }
  }
}
</style>
