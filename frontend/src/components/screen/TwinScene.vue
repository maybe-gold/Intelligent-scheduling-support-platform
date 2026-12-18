<template>
  <div class="twin-scene">
    <div ref="containerRef" class="ts-container"></div>
    <div ref="creditRef" style="display: none"></div>

    <!-- 加载遮罩 -->
    <div v-if="loading" class="ts-mask">
      <div class="sl-rings">
        <span class="sl-ring"></span>
        <span class="sl-ring sl-ring2"></span>
        <span class="sl-core">3D</span>
      </div>
      <div class="sl-title">{{ tip }}</div>
    </div>
    <div v-else-if="error" class="ts-mask">
      <span class="sl-title">{{ error }}</span>
    </div>
    <div v-if="!loading && !error" class="ts-hint">{{ hint }}</div>

    <!-- 调试工具行（仅 URL 带 ?pick=1 时渲染）：拾取坐标 / 复制相机参数 -->
    <div v-if="debugPick" class="ts-debug-row">
      <button
        v-if="editable"
        class="ts-pick-btn"
        :class="{ on: pickMode }"
        @click="togglePickMode"
      >
        {{ pickMode ? "🎯 拾取中" : "🎯 拾取坐标" }}
      </button>
      <button class="ts-pick-btn" @click="copyCamera">
        {{ camCopied ? "✓ 已复制" : "📷 相机参数" }}
      </button>
    </div>
    <div v-if="pickMode && pickedLngLat" class="ts-pick-readout">
      <span class="ts-pick-val">
        lng {{ pickedLngLat.lng.toFixed(6) }} · lat
        {{ pickedLngLat.lat.toFixed(6) }}
      </span>
      <button class="ts-pick-copy" @click.stop="copyPicked">
        {{ pickedCopied ? "已复制" : "复制" }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// 数字孪生场景（副通道展示 + 编辑器）：Cesium 三维地球——
// 天地图卫星影像底图（WebMercator XYZ，最高 18 级）+ GLB 模型按经纬度
// 以 Entity model 方式放置在影像对应位置（模型 Y-up 轴系由 Cesium 自动转换）。
// 实现规范来自公司源项目提炼文档（Desktop/glb-on-satellite-imagery.md）：
//   底图 §4.1 · 模型 Entity 方式 A §5.3 · 场景调优 §3 · 拾取 §8 · 初始视角 §10。
// editable 模式（场景配置编辑器用）：
//   - 点击地面 → 放置 placingModel 指定的模型（emit modelPlace）
//   - 点击模型 → 选中（emit modelSelect，金色高亮圈跟随）；选中期间禁用
//     地图拖拽等相机交互，避免相机和模型拖拽打架
//   - 按住选中的模型拖拽 → 移动位置（emit modelMoved 实时回写）
//   - 点击空白 / 编辑器「取消选中」按钮 → 取消选中，恢复相机交互
// 模型 scale=1 为 GLB 原始米制尺寸；minimumPixelSize=64 保证缩小后仍有保底像素。
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as Cesium from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { getEditorModelUrlByKey } from "@/config/models";
import { TIANDITU_KEY } from "@/config/map";

export interface TwinModelConfig {
  glbKey: string;
  name: string;
  lng: number;
  lat: number;
  rotDeg: number;
  scale: number;
  uid?: string; // 实例唯一标识（同一模型可放置多次）
}

export interface TwinSceneConfig {
  name?: string;
  center_lng: number;
  center_lat: number;
  span_deg: number;
  models: TwinModelConfig[];
}

const props = withDefaults(
  defineProps<{
    scene: TwinSceneConfig | null;
    editable?: boolean;
    placingModel?: { glbKey: string; name: string } | null;
  }>(),
  { editable: false, placingModel: null },
);

const emit = defineEmits<{
  (e: "modelClick", model: TwinModelConfig): void;
  (e: "modelSelect", uid: string): void;
  (e: "modelPlace", model: TwinModelConfig): void;
  (e: "modelMoved", uid: string, lng: number, lat: number): void;
}>();

const containerRef = ref<HTMLDivElement>();
const creditRef = ref<HTMLDivElement>();
const loading = ref(true);
const tip = ref("正在初始化三维场景…");
const error = ref("");
const selectedUid = ref("");

// —— 调试取点（URL 带 ?pick=1 才显示按钮）：点击地面读取经纬度，
//    用于路线/模型对齐时采集坐标；线上不带参数完全不渲染 ——
const debugPick = ref(false);
const pickMode = ref(false);
const pickedLngLat = ref<{ lng: number; lat: number } | null>(null);
const pickedCopied = ref(false);

function togglePickMode() {
  pickMode.value = !pickMode.value;
  pickedLngLat.value = null;
}

function copyPicked() {
  if (!pickedLngLat.value) return;
  const text = `${pickedLngLat.value.lng.toFixed(6)}, ${pickedLngLat.value.lat.toFixed(6)}`;
  navigator.clipboard?.writeText(text).then(() => {
    pickedCopied.value = true;
    setTimeout(() => (pickedCopied.value = false), 1500);
  });
}

// —— 调试：复制当前相机参数（lng/lat/height/heading/pitch/roll），对齐视角用 ——
const camCopied = ref(false);

function copyCamera() {
  if (!viewer) return;
  const c = viewer.camera.positionCartographic;
  const text = JSON.stringify({
    lng: +Cesium.Math.toDegrees(c.longitude).toFixed(6),
    lat: +Cesium.Math.toDegrees(c.latitude).toFixed(6),
    height: +c.height.toFixed(1),
    heading: +Cesium.Math.toDegrees(viewer.camera.heading).toFixed(2),
    pitch: +Cesium.Math.toDegrees(viewer.camera.pitch).toFixed(2),
    roll: +Cesium.Math.toDegrees(viewer.camera.roll).toFixed(2),
  });
  navigator.clipboard?.writeText(text).then(() => {
    camCopied.value = true;
    setTimeout(() => (camCopied.value = false), 1500);
  });
}

const hint = computed(() => {
  if (pickMode.value)
    return "拾取模式：点击地面读取经纬度（左下角复制）· 按钮可退出";
  if (loading.value) return tip.value;
  if (props.editable) {
    return props.placingModel
      ? `点击地面放置「${props.placingModel.name}」· 按住已放置的模型可拖拽`
      : "点击模型选中 · 选中后按住拖拽移动（地图交互暂停）· 点击空白处取消选中";
  }
  return "左键拖拽旋转 · 滚轮缩放 · 右键倾斜 · 点击模型看数据";
});

// —— 模型可见性（手动调优区：只改这两个阈值）——
// 相机拉远超过隐藏阈值（米）→ 隐藏全部模型省 GPU；
// 拉近低于恢复阈值 → 恢复显示。两阈值间为滞回区间，防临界高度来回闪烁
const MODEL_HIDE_HEIGHT = 1000; // 米
const MODEL_RESHOW_HEIGHT = 500; // 米
let modelsHiddenByDist = false;

// —— 飞入过渡动画（手动调优区：两端视角参数）——
// 参数可用调试按钮「📷 相机参数」实测后填入；duration 为过渡时长（秒）
const FLY_IN_FROM = {
  lng: 97.848976,
  lat: 23.988676,
  height: 3928.5,
  heading: 356.34,
  pitch: -34.41,
  roll: 360,
};
// 工作视角：初始飞入结尾 = 编辑器「恢复视角」落点（两者共用此参数）
const FLY_IN_TO = {
  lng: 97.853346,
  lat: 24.046614,
  height: 69.6,
  heading: 356.34,
  pitch: -34.41,
  roll: 0,
};
const FLY_IN_DURATION = 6.5; // 飞入动画时间
// —— 缩放下限（手动调优区）——
// 天地图影像最高 18 级（约 0.5 米/像素）：再放大也没有更清晰的图了，
// 用最小缩放距离限制相机无限拉近（值 ≈ 地面可见宽度的米数，150 ≈ 街景级）
const MIN_ZOOM_DISTANCE = 150; // 米

/** 相机高度变化后调用：按滞回区间切换模型显隐 */
function updateModelVisibility() {
  if (!viewer) return;
  const h = viewer.camera.positionCartographic.height;
  const before = modelsHiddenByDist;
  if (modelsHiddenByDist && h < MODEL_RESHOW_HEIGHT) modelsHiddenByDist = false;
  else if (!modelsHiddenByDist && h > MODEL_HIDE_HEIGHT)
    modelsHiddenByDist = true;
  if (before === modelsHiddenByDist) return;
  entitiesByKey.forEach(({ entity }) => {
    if (entity.model)
      entity.model.show = new Cesium.ConstantProperty(!modelsHiddenByDist);
  });
  if (highlightEntity) highlightEntity.show = !modelsHiddenByDist;
}

let viewer: Cesium.Viewer | null = null;
let handler: Cesium.ScreenSpaceEventHandler | null = null;
const entitiesByKey = new Map<
  string,
  { cfg: TwinModelConfig; entity: Cesium.Entity }
>();
let highlightEntity: Cesium.Entity | null = null;
let highlightUid = ""; // 高亮圈当前对应的实例 uid（删除模型时精准清理）
let dragItem: { cfg: TwinModelConfig; entity: Cesium.Entity } | null = null;
let disposed = false;
let resizeOb: ResizeObserver | null = null;

/** 选中高亮：金色半透明地面圆圈（跟随模型位置，半径约为场景跨度的 3%） */
function setHighlight(uid: string | null) {
  if (!viewer) return;
  if (highlightEntity) {
    viewer.entities.remove(highlightEntity);
    highlightEntity = null;
  }
  highlightUid = uid ?? "";
  if (!uid) return;
  const it = entitiesByKey.get(uid);
  if (!it) return;
  const spanM = props.scene!.span_deg * 111320;
  highlightEntity = viewer.entities.add({
    position: it.entity.position,
    ellipse: {
      semiMajorAxis: spanM * 0.03,
      semiMinorAxis: spanM * 0.03,
      material: Cesium.Color.YELLOW.withAlpha(0.55),
      height: 0,
    },
  });
}

/** 编辑模式：有选中模型 → 禁用地图拖拽等相机交互（拖拽只作用于模型）；取消选中恢复 */
function applyCameraEnabled() {
  if (!viewer) return;
  viewer.scene.screenSpaceCameraController.enableInputs = !(
    props.editable && !!selectedUid.value
  );
}

/** 统一选中入口（场景点击 / 右侧列表点击 / 放置落位）：高亮圈 + 相机禁用同步 */
function setSelected(uid: string) {
  selectedUid.value = uid;
  setHighlight(uid || null);
  applyCameraEnabled();
}

/** 取消选中：清高亮圈、结束拖拽态，恢复地图拖拽等相机交互 */
function clearSelection() {
  dragItem = null;
  setSelected("");
}

/** 加载并放置一个模型（Entity，文档 §5.3 方式 A） */
async function addModelVisual(cfg: TwinModelConfig) {
  const url = getEditorModelUrlByKey(cfg.glbKey);
  if (!url || !viewer) return;
  const key = cfg.uid ?? cfg.glbKey;
  const position = Cesium.Cartesian3.fromDegrees(cfg.lng, cfg.lat, 0);
  const hpr = new Cesium.HeadingPitchRoll(
    Cesium.Math.toRadians(cfg.rotDeg || 0),
    0,
    0,
  );
  const entity = viewer.entities.add({
    id: key,
    name: cfg.name,
    position,
    orientation: Cesium.Transforms.headingPitchRollQuaternion(position, hpr),
    model: {
      uri: url,
      scale: cfg.scale || 1,
      minimumPixelSize: 64, // 缩小到远处时保底像素（文档 §8 技巧）
      heightReference: Cesium.HeightReference.NONE, // 无地形，高度为椭球高
    },
  });
  entitiesByKey.set(key, { cfg, entity });
}

/**
 * 工作视角飞入：animate = true 时从远空间起点（FLY_IN_FROM）平滑飞入
 * 工作视角（FLY_IN_TO，场景由大到小）；animate = false 时直接就位（重建用）。
 */
function flyToInitial(animate: boolean) {
  if (!viewer) return;
  const destination = Cesium.Cartesian3.fromDegrees(
    FLY_IN_TO.lng,
    FLY_IN_TO.lat,
    FLY_IN_TO.height,
  );
  const orientation = {
    heading: Cesium.Math.toRadians(FLY_IN_TO.heading),
    pitch: Cesium.Math.toRadians(FLY_IN_TO.pitch),
    roll: Cesium.Math.toRadians(FLY_IN_TO.roll),
  };
  if (animate) {
    // 起点：远空间视角（FLY_IN_FROM）
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        FLY_IN_FROM.lng,
        FLY_IN_FROM.lat,
        FLY_IN_FROM.height,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(FLY_IN_FROM.heading),
        pitch: Cesium.Math.toRadians(FLY_IN_FROM.pitch),
        roll: Cesium.Math.toRadians(FLY_IN_FROM.roll),
      },
    });
    // 由大到小：平滑飞入工作视角
    viewer.camera.flyTo({
      destination,
      orientation,
      duration: FLY_IN_DURATION,
    });
  } else {
    viewer.camera.setView({ destination, orientation });
  }
  // 相机就位后按最终高度应用模型显隐（不依赖 changed 事件的触发时序）
  updateModelVisibility();
}

/** 重建实体与视角（场景配置对象被替换时；编辑中的局部变化走事件流） */
function rebuildFromConfig() {
  if (!viewer) {
    boot();
    return;
  }
  const s = props.scene;
  if (!s) return;
  viewer.entities.removeAll();
  entitiesByKey.clear();
  clearSelection();
  flyToInitial(false);
  const models = s.models ?? [];
  models.forEach((m, i) => {
    const cfg: TwinModelConfig = {
      ...m,
      uid: m.uid ?? `${m.glbKey}#${i + 1}`,
    };
    void addModelVisual(cfg);
  });
  updateModelVisibility();
}

// —— editable 交互（ScreenSpaceEventHandler，文档 §8 模式）——
function pickModelUid(windowPos: Cesium.Cartesian2): string | null {
  if (!viewer) return null;
  const picked = viewer.scene.pick(windowPos);
  const id = picked?.id;
  if (id && id.id && entitiesByKey.has(id.id)) return id.id as string;
  return null;
}

/** 点在选中态金色高亮圈上：视为抓取选中的模型（圈比模型大，直接点圈也能拖） */
function hitHighlight(windowPos: Cesium.Cartesian2): boolean {
  if (!viewer || !highlightEntity) return false;
  const picked = viewer.scene.pick(windowPos);
  return picked?.id === highlightEntity;
}

/** 窗口坐标 → 地表经纬度（无地形椭球拾取，文档 §8） */
function pickGround(windowPos: Cesium.Cartesian2) {
  if (!viewer) return null;
  const ray = viewer.camera.getPickRay(windowPos);
  if (!ray) return null;
  const cart = viewer.scene.globe.pick(ray, viewer.scene);
  if (!cart) return null;
  const carto = Cesium.Cartographic.fromCartesian(cart);
  return {
    lng: Cesium.Math.toDegrees(carto.longitude),
    lat: Cesium.Math.toDegrees(carto.latitude),
  };
}

function onLeftDown(motion: Cesium.ScreenSpaceEventHandler.PositionedEvent) {
  if (!props.editable || !viewer) return;
  const uid = pickModelUid(motion.position);
  if (uid) {
    // 命中模型 → 选中并进入拖拽（选中即禁用相机交互，拖拽只作用于模型）
    setSelected(uid);
    emit("modelSelect", uid);
    dragItem = entitiesByKey.get(uid) ?? null;
    return;
  }
  // 点在选中态高亮圈上 → 同样视为抓起选中模型进入拖拽
  if (selectedUid.value && hitHighlight(motion.position)) {
    dragItem = entitiesByKey.get(selectedUid.value) ?? null;
    return;
  }
  // 拾取模式（?pick=1 调试）：点击地面读经纬度（放置/选中暂停，避免误操作）
  if (pickMode.value) {
    const ll = pickGround(motion.position);
    if (ll) pickedLngLat.value = ll;
    return;
  }
  // 放置模式 + 点击地面（未命中任何模型）→ 落新模型
  if (props.placingModel) {
    const ll = pickGround(motion.position);
    if (ll) {
      const instUid = `${props.placingModel.glbKey}#${Date.now()}`;
      const cfg: TwinModelConfig = {
        glbKey: props.placingModel.glbKey,
        name: props.placingModel.name,
        lng: ll.lng,
        lat: ll.lat,
        rotDeg: 0,
        scale: 10,
        uid: instUid,
      };
      void addModelVisual(cfg).then(() => {
        setSelected(instUid); // 放置即选中：相机交互暂停，可直接拖拽微调
        emit("modelPlace", cfg);
      });
    }
    return;
  }
  // 点击空白 → 取消选中，恢复地图拖拽等相机交互
  if (selectedUid.value) {
    clearSelection();
    emit("modelSelect", "");
  }
}

function onMouseMove(motion: Cesium.ScreenSpaceEventHandler.MotionEvent) {
  if (!dragItem || !viewer || disposed) return;
  const ll = pickGround(motion.endPosition);
  if (!ll) return;
  dragItem.cfg.lng = ll.lng;
  dragItem.cfg.lat = ll.lat;
  dragItem.entity.position = new Cesium.ConstantPositionProperty(
    Cesium.Cartesian3.fromDegrees(ll.lng, ll.lat, 0),
  );
  setHighlight(dragItem.cfg.uid ?? null);
  emit("modelMoved", dragItem.cfg.uid ?? dragItem.cfg.glbKey, ll.lng, ll.lat);
}

/** 拖拽结束：仅结束拖拽态；相机是否恢复由选中态决定（选中期间保持禁用） */
function endDrag() {
  dragItem = null;
}

/** 构建场景：Viewer + 底图 + 交互 + 初始相机 + 配置模型 */
async function boot() {
  const s = props.scene;
  if (!s || !containerRef.value || viewer) return;
  error.value = "";
  try {
    tip.value = "正在初始化三维场景…";
    viewer = new Cesium.Viewer(containerRef.value, {
      baseLayer: false, // 底图下方手动加（天地图）
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      shouldAnimate: true,
      creditContainer: creditRef.value,
      contextOptions: { webgl: { alpha: true } }, // canvas 透明透出页面背景
    });

    // —— 场景调优（文档 §3）——
    viewer.scene.globe.enableLighting = false;
    viewer.shadows = false;
    viewer.scene.postProcessStages.fxaa.enabled = true;
    viewer.scene.skyBox.show = false;
    viewer.scene.sun.destroy();
    (viewer.scene as any).sun = undefined;
    viewer.scene.moon.destroy();
    (viewer.scene as any).moon = undefined;
    viewer.scene.backgroundColor = new Cesium.Color(0, 0, 0, 0);
    viewer.scene.light = new Cesium.DirectionalLight({
      direction: new Cesium.Cartesian3(0.354925, -0.890918, -0.283358), // 固定方向光，模型明暗稳定
    });
    viewer.screenSpaceEventHandler.removeInputAction(
      Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK, // 去掉默认双击聚焦
    );
    viewer.scene.screenSpaceCameraController.tiltEventTypes = [
      Cesium.CameraEventType.RIGHT_DRAG, // 倾斜改右键
    ];
    // 高度阈值切换模型显隐（percentageChanged 控制回调频率，非逐帧）
    viewer.camera.percentageChanged = 0.08;
    viewer.camera.changed.addEventListener(updateModelVisibility);

    // —— 天地图卫星底图（文档 §4.1）——
    viewer.imageryLayers.addImageryProvider(
      new Cesium.UrlTemplateImageryProvider({
        url: `https://t{s}.tianditu.gov.cn/DataServer?T=img_w&x={x}&y={y}&l={z}&tk=${TIANDITU_KEY}`,
        subdomains: ["0", "1", "2", "3", "4", "5", "6", "7"],
        tilingScheme: new Cesium.WebMercatorTilingScheme(),
        maximumLevel: 18, // 天地图最高 18 级
      }),
    );

    // —— 过渡动画起点：远空间视角（FLY_IN_FROM，加载完成后飞入工作视角）——
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        FLY_IN_FROM.lng,
        FLY_IN_FROM.lat,
        FLY_IN_FROM.height,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(FLY_IN_FROM.heading),
        pitch: Cesium.Math.toRadians(FLY_IN_FROM.pitch),
        roll: Cesium.Math.toRadians(FLY_IN_FROM.roll),
      },
    });

    // —— editable 交互接管 ——
    if (props.editable) {
      handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction(onLeftDown, Cesium.ScreenSpaceEventType.LEFT_DOWN);
      handler.setInputAction(
        onMouseMove,
        Cesium.ScreenSpaceEventType.MOUSE_MOVE,
      );
      viewer.scene.screenSpaceCameraController.minimumZoomDistance =
        MIN_ZOOM_DISTANCE;
      // 松手可能落在画布外（handler 的 LEFT_UP 收不到）→ window pointerup 兜底结束拖拽
      window.addEventListener("pointerup", endDrag);
    }

    // —— 已配置模型逐个落位 ——
    (window as any).__twinViewer = viewer; // DEBUG：实地诊断用（调通后删除）
    const models = s.models ?? [];
    for (let i = 0; i < models.length; i++) {
      const m = models[i];
      const cfg: TwinModelConfig = {
        ...m,
        uid: m.uid ?? `${m.glbKey}#${i + 1}`,
      };
      tip.value = `正在加载模型 · ${m.name}（${i + 1}/${models.length}）`;
      await addModelVisual(cfg);
    }
    updateModelVisibility(); // 初始高度可能已在隐藏阈值外
    loading.value = false;
    // 加载完成：副通道播「由大到小」飞入过渡；编辑器直接就位（所见即所得）
    flyToInitial(!props.editable);
  } catch (e) {
    loading.value = false;
    error.value = e instanceof Error ? e.message : "场景初始化失败";
  }
}

/** 重建实体与视角（场景配置对象被替换时；编辑中的局部变化走事件流） */
watch(
  () => props.scene,
  () => rebuildFromConfig(),
);

/** 编辑器滑条调用：按实例 uid 更新旋转/缩放 */
function setModelTransform(key: string, rotDeg: number, scale: number) {
  const it = entitiesByKey.get(key);
  if (!it) return;
  it.cfg.rotDeg = rotDeg;
  it.cfg.scale = scale;
  const position = it.entity.position.getValue(Cesium.JulianDate.now());
  it.entity.orientation = new Cesium.ConstantProperty(
    Cesium.Transforms.headingPitchRollQuaternion(
      position,
      new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(rotDeg), 0, 0),
    ),
  );
  if (it.entity.model)
    it.entity.model.scale = new Cesium.ConstantProperty(scale);
}

/** 编辑器调用：按实例 uid 移除模型（高亮一并清理） */
function removeModelVisual(key: string) {
  const it = entitiesByKey.get(key);
  if (!it) return;
  viewer?.entities.remove(it.entity);
  entitiesByKey.delete(key);
  if (highlightUid === key) setHighlight(null); // 删除选中模型时同步清高亮圈
  if (selectedUid.value === key) {
    selectedUid.value = "";
    applyCameraEnabled();
  }
}

/** 编辑器列表调用：按实例 uid 选中（高亮同步，地图交互暂停） */
function selectModelVisual(key: string) {
  setSelected(key);
}

/** 编辑器「恢复视角」：相机飞回工作视角（与初始飞入结尾一致） */
function resetView() {
  if (!viewer) return;
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      FLY_IN_TO.lng,
      FLY_IN_TO.lat,
      FLY_IN_TO.height,
    ),
    orientation: {
      heading: Cesium.Math.toRadians(FLY_IN_TO.heading),
      pitch: Cesium.Math.toRadians(FLY_IN_TO.pitch),
      roll: Cesium.Math.toRadians(FLY_IN_TO.roll),
    },
    duration: 1.5,
  });
}

defineExpose({
  setModelTransform,
  removeModelVisual,
  selectModelVisual,
  clearSelection,
  resetView,
});

onMounted(() => {
  // 调试取点：仅 URL 带 ?pick=1 时启用（线上不带参数完全不渲染按钮）
  debugPick.value = new URLSearchParams(window.location.search).has("pick");
  boot();
});
onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener("pointerup", endDrag);
  handler?.destroy();
  resizeOb?.disconnect();
  viewer?.destroy();
  viewer = null;
  entitiesByKey.clear();
});
</script>

<style scoped lang="scss">
.twin-scene {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  .ts-container {
    position: absolute;
    inset: 0;
  }
  .ts-mask {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: rgba(4, 18, 32, 0.85);
    .sl-rings {
      position: relative;
      width: 84px;
      height: 84px;
      .sl-ring {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        border: 3px solid transparent;
        border-top-color: #35c6ff;
        border-right-color: #35c6ff;
        animation: ts-spin 1.1s linear infinite;
      }
      .sl-ring2 {
        inset: 9px;
        border-top-color: rgba(53, 198, 255, 0.35);
        border-right-color: transparent;
        animation: ts-spin 1.6s linear infinite reverse;
      }
      .sl-core {
        position: absolute;
        inset: 20px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        font-weight: 700;
        color: #7fd6ff;
        background: radial-gradient(
          circle,
          rgba(53, 198, 255, 0.18),
          rgba(4, 18, 32, 0.1) 70%
        );
        animation: ts-pulse 1.6s ease-in-out infinite;
      }
    }
    .sl-title {
      font-size: 13px;
      color: #cfe9ff;
      letter-spacing: 1px;
    }
  }
  .ts-hint {
    position: absolute;
    right: 10px;
    bottom: 8px;
    z-index: 5;
    font-size: 11px;
    color: rgba(159, 212, 255, 0.75);
    pointer-events: none;
    background: rgba(4, 18, 28, 0.7);
    padding: 3px 8px;
    border-radius: 4px;
  }
  .ts-debug-row {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 10;
    display: flex;
    gap: 8px;
  }
  .ts-pick-btn {
    font-size: 12px;
    padding: 4px 12px;
    cursor: pointer;
    font-family: inherit;
    color: #ffd04b;
    background: rgba(4, 18, 28, 0.85);
    border: 1px dashed rgba(255, 208, 75, 0.7);
    border-radius: 6px;
    &.on {
      color: #04121c;
      background: #ffd04b;
      border-style: solid;
    }
  }
  .ts-pick-readout {
    position: absolute;
    left: 10px;
    bottom: 8px;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 11px;
    font-family: Consolas, monospace;
    color: #cfe9ff;
    background: rgba(4, 18, 28, 0.85);
    border: 1px solid rgba(53, 198, 255, 0.45);
    border-radius: 6px;
    padding: 5px 10px;
    .ts-pick-copy {
      font-size: 11px;
      padding: 2px 8px;
      cursor: pointer;
      color: #7fd6ff;
      background: rgba(53, 198, 255, 0.12);
      border: 1px solid rgba(53, 198, 255, 0.45);
      border-radius: 4px;
      &:hover {
        background: rgba(53, 198, 255, 0.25);
      }
    }
  }
}
@keyframes ts-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ts-pulse {
  50% {
    transform: scale(0.92);
    opacity: 0.75;
  }
}
</style>
