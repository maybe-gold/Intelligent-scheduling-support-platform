<template>
  <div class="ol-demo">
    <!-- 左栏 功能面板 -->
    <div class="ol-panel">
      <div class="op-title">
        <global-outlined />
        <span>{{ t("olDemo.title") }}</span>
      </div>

      <!-- 底图切换 -->
      <div class="op-block">
        <div class="op-label">{{ t("olDemo.basemap") }}</div>
        <a-radio-group v-model:value="basemap" size="small" class="op-basemap">
          <a-radio-button value="osm">{{ t("olDemo.basemapOsm") }}</a-radio-button>
          <a-radio-button value="vec" :disabled="!TIANDITU_KEY">{{ t("olDemo.basemapVec") }}</a-radio-button>
          <a-radio-button value="img" :disabled="!TIANDITU_KEY">{{ t("olDemo.basemapImg") }}</a-radio-button>
        </a-radio-group>
        <div v-if="!TIANDITU_KEY" class="op-tip">{{ t("olDemo.tiandituTip") }}</div>
      </div>

      <!-- 演示模式 -->
      <div class="op-block">
        <div class="op-label">{{ t("olDemo.modeLabel") }}</div>
        <a-radio-group v-model:value="mode" size="small" class="op-modes">
          <a-radio-button value="overview">{{ t("olDemo.modeOverview") }}</a-radio-button>
          <a-radio-button value="cluster">{{ t("olDemo.modeCluster") }}</a-radio-button>
          <a-radio-button value="heatmap">{{ t("olDemo.modeHeatmap") }}</a-radio-button>
          <a-radio-button value="measure">{{ t("olDemo.modeMeasure") }}</a-radio-button>
          <a-radio-button value="fence">{{ t("olDemo.modeFence") }}</a-radio-button>
        </a-radio-group>
        <div class="op-desc">{{ modeDesc }}</div>
      </div>

      <!-- 电子围栏：绘制/编辑 → 命名保存 → 列表管理 -->
      <div v-if="mode === 'fence'" class="op-block">
        <div v-if="pendingFence || editingFence" class="op-fence-draft">
          <div class="op-fence-draft-title">
            {{ editingFence ? t("olDemo.fenceEditing") : t("olDemo.fenceDrawTip") }}
          </div>
          <a-input
            v-model:value="fenceName"
            size="small"
            :placeholder="t('olDemo.fenceNamePlaceholder')"
            :maxlength="32"
          />
          <div class="op-tip">{{ t("olDemo.fenceEditTip") }}</div>
          <a-space class="op-fence-actions">
            <a-button type="primary" size="small" @click="saveFence">{{ t("common.save") }}</a-button>
            <a-button size="small" @click="discardFence">{{ t("olDemo.fenceDiscard") }}</a-button>
          </a-space>
        </div>
        <a-button v-else size="small" block type="primary" ghost @click="startFenceDraw">
          {{ t("olDemo.fenceDraw") }}
        </a-button>

        <div class="op-label op-fence-list-label">{{ t("olDemo.fenceList") }}</div>
        <div class="op-fence-list">
          <div
            v-for="f in fences"
            :key="f.id"
            class="op-fence"
            :class="{ disabled: !f.enabled, editing: editingFence?.id === f.id }"
          >
            <div class="of-main">
              <span class="of-name">{{ f.name }}</span>
              <span class="of-time">{{ f.update_time }}</span>
            </div>
            <div class="of-actions">
              <a-switch
                :checked="f.enabled"
                size="small"
                :title="t('olDemo.fenceEnabledTip')"
                @change="(v: any) => toggleFence(f, v)"
              />
              <edit-outlined class="of-edit" @click="startEditFence(f)" />
              <delete-outlined class="of-del" @click="removeFence(f)" />
            </div>
          </div>
          <a-empty
            v-if="!fences.length && !fenceLoading"
            :description="t('olDemo.fenceEmpty')"
            :image-style="{ height: '48px' }"
          />
        </div>
        <div class="op-tip">{{ t("olDemo.fenceEnabledTip") }}</div>
      </div>

      <!-- 口岸列表（overview 模式：点击飞行定位） -->
      <div v-if="mode === 'overview'" class="op-block op-ports">
        <div class="op-label">{{ t("olDemo.ports") }}</div>
        <div
          v-for="p in PORTS"
          :key="p.code"
          class="op-port"
          @click="flyToPort(p)"
        >
          <span class="op-port-name">{{ p.name }}</span>
          <span class="op-port-city">{{ p.realCity }}</span>
          <a-tag class="op-port-code">{{ p.code }}</a-tag>
        </div>
      </div>

      <!-- 测量工具 -->
      <div v-if="mode === 'measure'" class="op-block">
        <a-space>
          <a-button size="small" :type="drawType === 'LineString' ? 'primary' : 'default'" @click="setDrawType('LineString')">
            {{ t("olDemo.drawLine") }}
          </a-button>
          <a-button size="small" :type="drawType === 'Polygon' ? 'primary' : 'default'" @click="setDrawType('Polygon')">
            {{ t("olDemo.drawPolygon") }}
          </a-button>
          <a-button size="small" danger :disabled="!measureItems.length" @click="clearMeasures">
            {{ t("olDemo.measureClear") }}
          </a-button>
        </a-space>

        <div class="op-label op-measure-list-label">{{ t("olDemo.measureList") }}</div>
        <div class="op-measure-list">
          <div v-for="m in measureItems" :key="m.id" class="op-measure">
            <a-tag :color="m.type === 'Polygon' ? 'orange' : 'blue'" class="om-tag">
              {{ m.type === "Polygon" ? t("olDemo.drawPolygon") : t("olDemo.drawLine") }}
            </a-tag>
            <span class="om-value">{{ m.label }}</span>
            <span class="om-time">{{ m.time }}</span>
            <delete-outlined class="om-del" @click="deleteMeasure(m.id)" />
          </div>
          <a-empty
            v-if="!measureItems.length"
            :description="t('olDemo.measureEmpty')"
            :image-style="{ height: '40px' }"
          />
        </div>
        <div class="op-tip">{{ t("olDemo.measureSessionTip") }}</div>
      </div>

      <div class="op-block">
        <a-button size="small" block @click="resetView">{{ t("olDemo.resetView") }}</a-button>
      </div>

      <div class="op-note">{{ t("olDemo.dataNote") }}</div>
    </div>

    <!-- 地图 -->
    <div class="ol-map-wrap">
      <div ref="mapRef" class="ol-map"></div>
      <!-- 要素详情弹窗（Overlay 载体） -->
      <div v-show="popupVisible" ref="popupRef" class="ol-popup">
        <button class="ol-popup-close" @click="closePopup">✕</button>
        <template v-if="popupPort">
          <div class="ol-popup-title">
            {{ popupPort.name }}
            <a-tag color="blue" class="ol-popup-code">{{ popupPort.code }}</a-tag>
          </div>
          <div class="ol-popup-row"><span>{{ t("olDemo.popupCity") }}</span><b>{{ popupPort.realCity }}</b></div>
          <div class="ol-popup-row"><span>{{ t("olDemo.popupCapacity") }}</span><b>{{ t("olDemo.capacityValue", { n: popupPort.designCapacity }) }}</b></div>
          <div class="ol-popup-row"><span>{{ t("olDemo.popupChannels") }}</span><b>{{ t("olDemo.channelValue", { n: popupPort.channelCount }) }}</b></div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import dayjs from "dayjs";
import { message, Modal } from "ant-design-vue";
import { GlobalOutlined, DeleteOutlined, EditOutlined } from "@ant-design/icons-vue";
import { TIANDITU_KEY } from "@/config/map";
import http from "@/utils/http";
import portsData from "@/assets/geo/ports.json";
import "ol/ol.css";
import OlMap from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import HeatmapLayer from "ol/layer/Heatmap";
import VectorSource from "ol/source/Vector";
import Cluster from "ol/source/Cluster";
import XYZ from "ol/source/XYZ";
import OSM from "ol/source/OSM";
import { defaults as defaultControls, ScaleLine } from "ol/control";
import Overlay from "ol/Overlay";
import Draw from "ol/interaction/Draw";
import Modify from "ol/interaction/Modify";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import LineString from "ol/geom/LineString";
import Polygon from "ol/geom/Polygon";
import { Style, Fill, Stroke, Text, Circle as CircleStyle } from "ol/style";
import { fromLonLat, toLonLat } from "ol/proj";
import { getLength, getArea } from "ol/sphere";

const { t } = useI18n();

// ---------- 数据（与在途监管 / 首页大屏同源的演示数据） ----------
const PORTS = portsData as any[];

// G8511 昆磨运输走廊线路（经纬度 [lng, lat]）
const ROUTE: [number, number][] = [
  [102.83, 24.95], // 昆明
  [102.55, 24.35], // 玉溪
  [102.0, 23.6], // 元江
  [101.69, 23.43], // 墨江
  [100.97, 23.06], // 宁洱
  [100.8, 22.01], // 景洪
  [101.14, 21.19] // 磨憨口岸
];

const CAMERAS = [
  { name: "昆明南收费站卡口", lng: 102.8, lat: 24.92 },
  { name: "呈贡高速卡口", lng: 102.79, lat: 24.82 },
  { name: "玉溪段监控", lng: 102.55, lat: 24.33 },
  { name: "元江特大桥监控", lng: 102.02, lat: 23.58 },
  { name: "墨江服务区卡口", lng: 101.69, lat: 23.42 },
  { name: "宁洱隧道口监控", lng: 100.99, lat: 23.05 },
  { name: "景洪城区卡口", lng: 100.8, lat: 22.02 },
  { name: "磨憨口岸联检卡口", lng: 101.14, lat: 21.22 }
];

// ---------- 底图 ----------
// 默认选型：有天地图 Key 用矢量底图（国内网络 OSM 瓦片常不可达），无 Key 回退 OSM
const basemap = ref<"osm" | "vec" | "img">(TIANDITU_KEY ? "vec" : "osm");

/** 天地图 XYZ 底图（T=vec_w 矢量 / img_w 影像 + 对应注记层） */
function tiandituLayers(baseType: string, noteType: string): TileLayer<XYZ>[] {
  const mk = (type: string) =>
    new TileLayer({
      visible: false, // 初始统一隐藏，由 applyBasemap() 按当前选项同步
      source: new XYZ({
        url: `https://t{0-7}.tianditu.gov.cn/DataServer?T=${type}&x={x}&y={y}&l={z}&tk=${TIANDITU_KEY}`,
        maxZoom: 18
      })
    });
  return [mk(baseType), mk(noteType)];
}

const basemapLayers: Record<string, TileLayer<XYZ>[]> = {
  osm: [new TileLayer({ source: new OSM(), visible: false })],
  vec: TIANDITU_KEY ? tiandituLayers("vec_w", "cva_w") : [],
  img: TIANDITU_KEY ? tiandituLayers("img_w", "cia_w") : []
};
const allBasemapLayers = Object.values(basemapLayers).flat();

/** 按当前底图选项同步可见性 */
function applyBasemap() {
  for (const [key, layers] of Object.entries(basemapLayers)) {
    layers.forEach((l) => l.setVisible(key === basemap.value));
  }
}

watch(basemap, applyBasemap);

// ---------- 矢量图层 ----------
const PORT_STYLE = new Style({
  image: new CircleStyle({
    radius: 9,
    fill: new Fill({ color: "rgba(0, 89, 156, 0.85)" }),
    stroke: new Stroke({ color: "#fff", width: 2.5 })
  }),
  text: new Text({
    text: "",
    offsetY: 20,
    font: "12px 'Microsoft YaHei', sans-serif",
    fill: new Fill({ color: "#16283c" }),
    stroke: new Stroke({ color: "rgba(255,255,255,0.9)", width: 3 }),
    textBaseline: "middle"
  })
});

function buildPortsLayer() {
  const source = new VectorSource();
  for (const p of PORTS) {
    // 每个要素克隆共享样式并写入自己的名称标注
    const style = PORT_STYLE.clone();
    style.getText().setText(p.name);
    const f = new Feature(new Point(fromLonLat([p.lon, p.lat])));
    f.set("port", p);
    f.setStyle(style);
    source.addFeature(f);
  }
  return new VectorLayer({ source, visible: true });
}

function buildRouteLayer() {
  const source = new VectorSource();
  // 走廊主线
  source.addFeature(
    new Feature(
      new LineString(ROUTE.map(([lng, lat]) => fromLonLat([lng, lat])))
    )
  );
  // 沿线卡口
  for (const c of CAMERAS) {
    source.addFeature(new Feature(new Point(fromLonLat([c.lng, c.lat]))));
  }
  return new VectorLayer({
    source,
    visible: true,
    style: (feature) => {
      if (feature.getGeometry() instanceof LineString) {
        return new Style({
          stroke: new Stroke({ color: "#0088f0", width: 4, lineDash: [10, 6] })
        });
      }
      return new Style({
        image: new CircleStyle({
          radius: 6,
          fill: new Fill({ color: "#35c6ff" }),
          stroke: new Stroke({ color: "#fff", width: 1.5 })
        })
      });
    }
  });
}

/** 沿走廊随机取点（聚合/热力共用），演示数据无任何真实含义 */
function randomRoutePoint(): [number, number] {
  const i = Math.floor(Math.random() * (ROUTE.length - 1));
  const [x1, y1] = ROUTE[i];
  const [x2, y2] = ROUTE[i + 1];
  const k = Math.random();
  const lng = x1 + (x2 - x1) * k + (Math.random() - 0.5) * 0.25;
  const lat = y1 + (y2 - y1) * k + (Math.random() - 0.5) * 0.25;
  return [lng, lat];
}

const UNCLUSTERED_STYLE = new Style({
  image: new CircleStyle({
    radius: 6,
    fill: new Fill({ color: "#22b573" }),
    stroke: new Stroke({ color: "#fff", width: 1.5 })
  })
});

function clusterStyle(feature: any) {
  const size = feature.get("features")?.length || 0;
  if (size <= 1) return UNCLUSTERED_STYLE;
  const r = Math.min(11 + size, 28);
  return new Style({
    image: new CircleStyle({
      radius: r,
      fill: new Fill({ color: "rgba(0, 136, 240, 0.55)" }),
      stroke: new Stroke({ color: "#fff", width: 2 })
    }),
    text: new Text({
      text: String(size),
      font: "12px 'Microsoft YaHei', sans-serif",
      fill: new Fill({ color: "#fff" })
    })
  });
}

function buildClusterLayer() {
  const source = new VectorSource();
  for (let i = 0; i < 120; i++) {
    const [lng, lat] = randomRoutePoint();
    source.addFeature(new Feature(new Point(fromLonLat([lng, lat]))));
  }
  const clusterSource = new Cluster({ source, distance: 45 });
  return new VectorLayer({ source: clusterSource, style: clusterStyle, visible: false });
}

function buildHeatmapLayer() {
  const source = new VectorSource();
  for (let i = 0; i < 260; i++) {
    const [lng, lat] = randomRoutePoint();
    const f = new Feature(new Point(fromLonLat([lng, lat])));
    f.set("weight", 0.2 + Math.random() * 0.8);
    source.addFeature(f);
  }
  return new HeatmapLayer({
    source,
    weight: (f: any) => f.get("weight"),
    visible: false,
    blur: 18,
    radius: 14
  });
}

// ---------- 绘制测量 ----------
const drawLayer = new VectorLayer({ source: new VectorSource(), visible: false });
// 已完成测量：存 sessionStorage（会话级本地留存），刷新页面可回看，不入库
const MEASURE_KEY = "ol_measure_history";
const measureItems = ref<any[]>([]);

const drawType = ref<"LineString" | "Polygon">("LineString");
let draw: Draw | null = null;
let measureTooltip: Overlay | null = null;

function measureText(geom: any): string {
  if (geom instanceof Polygon) {
    const area = getArea(geom, { projection: "EPSG:3857" });
    return `${t("olDemo.measuredArea")}：${formatArea(area)}`;
  }
  const len = getLength(geom, { projection: "EPSG:3857" });
  return `${t("olDemo.measuredLength")}：${formatLength(len)}`;
}
function formatLength(m: number) {
  return m > 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(0)} m`;
}
function formatArea(m2: number) {
  return m2 > 1e6 ? `${(m2 / 1e6).toFixed(2)} km²` : `${m2.toFixed(0)} m²`;
}

function measureFeatureStyle(label: string) {
  return new Style({
    stroke: new Stroke({ color: "#e5563f", width: 3 }),
    fill: new Fill({ color: "rgba(229, 86, 63, 0.15)" }),
    text: new Text({
      text: label,
      font: "12px 'Microsoft YaHei', sans-serif",
      offsetY: -8,
      fill: new Fill({ color: "#e5563f" }),
      stroke: new Stroke({ color: "rgba(255,255,255,0.9)", width: 3 })
    })
  });
}

function buildMeasureLayer() {
  measureLayer = new VectorLayer({
    source: new VectorSource(),
    style: null, // 要素逐个带标注样式
    visible: false
  });
}

/** 读 sessionStorage 恢复历史测量 */
function loadMeasures() {
  try {
    measureItems.value = JSON.parse(sessionStorage.getItem(MEASURE_KEY) || "[]");
  } catch {
    measureItems.value = [];
  }
  renderMeasureLayer();
}

function persistMeasures() {
  try {
    sessionStorage.setItem(MEASURE_KEY, JSON.stringify(measureItems.value));
  } catch {
    /* 隐私模式等场景存储失败时静默 */
  }
}

/** 把记录渲染成带标注的要素 */
function renderMeasureLayer() {
  const source = measureLayer.getSource()!;
  source.clear();
  for (const m of measureItems.value) {
    const coords = (m.points as [number, number][]).map(([lng, lat]) => fromLonLat([lng, lat]));
    const geom = m.type === "Polygon" ? new Polygon([coords]) : new LineString(coords);
    const feat = new Feature(geom);
    feat.setStyle(measureFeatureStyle(m.label));
    source.addFeature(feat);
  }
}

/** drawend：草图顶点转经纬度 → 入本地记录并渲染 */
function commitMeasure(geom: any) {
  const isPoly = geom instanceof Polygon;
  const coords: any = geom.getCoordinates();
  const flat: number[][] = isPoly ? coords[0] : coords;
  const points = flat.map((c: number[]) => {
    const [lng, lat] = toLonLat(c);
    return [Number(lng.toFixed(5)), Number(lat.toFixed(5))];
  });
  measureItems.value.unshift({
    id: Date.now(),
    type: isPoly ? "Polygon" : "LineString",
    points,
    label: measureText(geom),
    time: dayjs().format("HH:mm:ss")
  });
  persistMeasures();
  renderMeasureLayer();
}

function deleteMeasure(id: number) {
  measureItems.value = measureItems.value.filter((m) => m.id !== id);
  persistMeasures();
  renderMeasureLayer();
}

function clearMeasures() {
  measureItems.value = [];
  persistMeasures();
  renderMeasureLayer();
}

function stopDraw() {
  if (draw) {
    map?.removeInteraction(draw);
    draw = null;
  }
  // 中途退出绘制（切模式/切类型/ESC）时清理跟随指针的测量提示浮层，避免残留在地图上
  if (measureTooltip) {
    measureTooltip.setElement(null);
    map?.removeOverlay(measureTooltip);
    measureTooltip = null;
  }
}

function startDraw() {
  stopDraw();
  if (!map) return;
  draw = new Draw({ source: drawLayer.getSource()!, type: drawType.value });
  draw.on("drawstart", (e: any) => {
    const tooltipEl = document.createElement("div");
    tooltipEl.className = "ol-measure-tip";
    measureTooltip = new Overlay({
      element: tooltipEl,
      offset: [14, 0],
      positioning: "center-left"
    });
    map!.addOverlay(measureTooltip);
    const geom = e.feature.getGeometry();
    measureTooltip.setPosition(geom.getLastCoordinate());
    geom.on("change", (ev: any) => {
      measureTooltip?.setPosition(ev.target.getLastCoordinate());
      tooltipEl.innerHTML = measureText(ev.target);
    });
  });
  draw.on("drawend", (e: any) => {
    // 提交进本地记录（测量层带标注渲染），草图从绘制层移除避免重复。
    // 注意：OL 的 Draw 先派发 drawend、之后才把要素加入 source（finishDrawing 源码顺序），
    // 此刻同步 removeFeature 是空操作，需在微任务时机（要素已入 source）再移除
    commitMeasure(e.feature.getGeometry());
    queueMicrotask(() => drawLayer.getSource()?.removeFeature(e.feature));
    measureTooltip?.setElement(null);
    map?.removeOverlay(measureTooltip!);
    measureTooltip = null;
  });
  map.addInteraction(draw);
}

function setDrawType(type: "LineString" | "Polygon") {
  drawType.value = type;
  startDraw();
}

// ---------- 电子围栏（保存到 /geo/fence，作为在途监管预警区域来源；支持二次编辑顶点） ----------
const fences = ref<any[]>([]);
const fenceLoading = ref(false);
const pendingFence = ref(false);
const editingFence = ref<any>(null);
const fenceName = ref("");
let fenceDraw: Draw | null = null;
let fenceModify: Modify | null = null;
let draftFeature: Feature | null = null;
let hiddenFenceFeat: any = null; // 编辑中被隐藏的原围栏要素

const FENCE_DONE_STYLE = new Style({
  stroke: new Stroke({ color: "#f5c518", width: 2 }),
  fill: new Fill({ color: "rgba(255, 212, 0, 0.15)" })
});
const FENCE_DISABLED_STYLE = new Style({
  stroke: new Stroke({ color: "#9aa4b1", width: 1.5, lineDash: [6, 5] }),
  fill: new Fill({ color: "rgba(154, 164, 177, 0.1)" })
});
const FENCE_DRAFT_STYLE = new Style({
  stroke: new Stroke({ color: "#f5c518", width: 2.5, lineDash: [9, 7] }),
  fill: new Fill({ color: "rgba(255, 212, 0, 0.22)" })
});
// 编辑态顶点手柄样式（拖拽移动 / 双击删除）
const FENCE_VERTEX_STYLE = new Style({
  image: new CircleStyle({
    radius: 6,
    fill: new Fill({ color: "#f5c518" }),
    stroke: new Stroke({ color: "#16283c", width: 2 })
  })
});
// 空样式 = 不渲染任何图元。OpenLayers 中 setStyle(null) 是“回退图层样式”而非隐藏，
// 隐藏原围栏要素必须用空 Style
const FENCE_HIDDEN_STYLE = new Style({});

function buildFenceLayer() {
  fenceLayer = new VectorLayer({
    source: new VectorSource(),
    style: FENCE_DONE_STYLE,
    visible: false
  });
  fenceDraftLayer = new VectorLayer({
    source: new VectorSource(),
    style: FENCE_DRAFT_STYLE,
    visible: false
  });
}

/** 按 fences 数组渲染围栏要素（停用围栏用灰色虚线区分） */
function renderFences() {
  const source = fenceLayer.getSource()!;
  source.clear();
  hiddenFenceFeat = null;
  for (const f of fences.value) {
    if (!Array.isArray(f.points) || f.points.length < 3) continue;
    const ring = f.points.map(([lng, lat]: [number, number]) => fromLonLat([lng, lat]));
    const feat = new Feature(new Polygon([ring]));
    feat.set("fenceId", f.id);
    feat.setStyle(f.enabled ? FENCE_DONE_STYLE : FENCE_DISABLED_STYLE);
    source.addFeature(feat);
  }
}

/** 拉取围栏列表并渲染 */
async function loadFences() {
  fenceLoading.value = true;
  try {
    fences.value = (await http.get("/geo/fence")) as any[];
    renderFences();
  } catch {
    /* 接口失败时静默，面板为空列表 */
  } finally {
    fenceLoading.value = false;
  }
}

/** 开始绘制新围栏（黄色虚线草稿） */
function startFenceDraw() {
  stopEditFence();
  stopFenceDraw();
  fenceDraftLayer.getSource()!.clear();
  draftFeature = null;
  pendingFence.value = false;
  fenceName.value = "";
  if (!map) return;
  fenceDraw = new Draw({
    source: fenceDraftLayer.getSource()!,
    type: "Polygon",
    style: FENCE_DRAFT_STYLE
  });
  fenceDraw.on("drawend", (e: any) => {
    draftFeature = e.feature;
    pendingFence.value = true;
    // 画完一张即收起绘制交互：避免完成后误点击再起一张草图（误覆盖 draftFeature）
    stopFenceDraw();
  });
  map.addInteraction(fenceDraw);
}

function stopFenceDraw() {
  if (fenceDraw) {
    map?.removeInteraction(fenceDraw);
    fenceDraw = null;
  }
}

/** 编辑模式：Alt + 点击顶点删除（几何自管，不依赖 Modify 内部删点状态） */
function removeDraftVertex(pixel: number[]) {
  const geom = draftFeature?.getGeometry() as Polygon | undefined;
  if (!geom || !map) return;
  const ring = geom.getCoordinates()[0];
  // 三角形是最少可用围栏（环 = 3 顶点 + 闭合点），不允许继续删
  if (ring.length <= 4) {
    message.info(t("olDemo.fenceMinVertices"));
    return;
  }
  let best = -1;
  let bestD = 8 * 8; // 与 Modify pixelTolerance 一致
  for (let i = 0; i < ring.length; i++) {
    const px = map.getPixelFromCoordinate(ring[i]);
    const d = (px[0] - pixel[0]) ** 2 + (px[1] - pixel[1]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best === -1) return;
  ring.splice(best, 1);
  if (best === 0) ring[ring.length - 1] = ring[0]; // 重新闭合
  geom.setCoordinates([ring]);
}

/** 进入编辑：隐藏原要素，把顶点克隆到草稿层并挂 Modify（拖拽顶点 / Alt+点击删点） */
function startEditFence(f: any) {
  if (pendingFence.value) discardFence();
  stopFenceDraw();
  stopEditFence();
  editingFence.value = f;
  fenceName.value = f.name;
  renderFences();
  const src = fenceLayer.getSource()!;
  src.getFeatures().forEach((feat: any) => {
    if (feat.get("fenceId") === f.id) {
      hiddenFenceFeat = feat;
      feat.setStyle(FENCE_HIDDEN_STYLE); // 隐藏原件（空样式不渲染），编辑完成/取消后随 renderFences 恢复
    }
  });
  const ring = f.points.map(([lng, lat]: [number, number]) => fromLonLat([lng, lat]));
  draftFeature = new Feature(new Polygon([ring]));
  draftFeature.setStyle(FENCE_DRAFT_STYLE);
  fenceDraftLayer.getSource()!.addFeature(draftFeature);
  fenceDraftLayer.setVisible(true);
  if (!map) return;
  fenceModify = new Modify({
    source: fenceDraftLayer.getSource()!,
    style: FENCE_VERTEX_STYLE,
    pixelTolerance: 8
    // 删顶点不走 Modify 的 deleteCondition（依赖其内部拖拽状态，行为不稳）：
    // 由 map.on("click") 的 Alt+点击分支调用 removeDraftVertex 自管实现
  });
  map.addInteraction(fenceModify);
}

/** 退出编辑态 */
function stopEditFence() {
  if (fenceModify) {
    map?.removeInteraction(fenceModify);
    fenceModify = null;
  }
  fenceDraftLayer.getSource()!.clear();
  draftFeature = null;
  editingFence.value = null;
  if (hiddenFenceFeat) {
    hiddenFenceFeat = null;
    renderFences(); // 恢复被隐藏的原要素样式
  }
}

/** 放弃草稿/编辑 */
function discardFence() {
  if (editingFence.value) {
    stopEditFence();
    return;
  }
  fenceDraftLayer.getSource()!.clear();
  draftFeature = null;
  pendingFence.value = false;
  fenceName.value = "";
  startFenceDraw();
}

/** 草稿环坐标 → 经纬度（去掉闭合重复点，保留 5 位小数） */
function draftRing(): number[][] {
  let coords = (draftFeature!.getGeometry() as Polygon).getCoordinates()[0];
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) coords = coords.slice(0, -1);
  return coords.map((c: number[]) => {
    const [lng, lat] = toLonLat(c);
    return [Number(lng.toFixed(5)), Number(lat.toFixed(5))];
  });
}

/** 保存：新建走 POST，编辑走 PUT（顶点拖拽/删点的结果一并回写） */
async function saveFence() {
  const name = fenceName.value.trim();
  if (!name) {
    message.warning(t("olDemo.fenceNeedName"));
    return;
  }
  if (!draftFeature) return;
  const points = draftRing();
  try {
    if (editingFence.value) {
      await http.put(`/geo/fence/${editingFence.value.id}`, { name, points });
      message.success(t("olDemo.fenceUpdated"));
      stopEditFence();
    } else {
      await http.post("/geo/fence", { name, points, enabled: 1 });
      message.success(t("olDemo.fenceSaved"));
      pendingFence.value = false;
      draftFeature = null;
      fenceName.value = "";
      fenceDraftLayer.getSource()!.clear();
      startFenceDraw();
    }
    await loadFences();
  } catch {
    message.error(editingFence.value ? t("olDemo.fenceUpdateFail") : t("olDemo.fenceSaveFail"));
  }
}

/** 启停围栏（停用的不在在途监管渲染） */
async function toggleFence(f: any, v: boolean) {
  try {
    await http.put(`/geo/fence/${f.id}`, { enabled: v ? 1 : 0 });
    f.enabled = v;
    const source = fenceLayer.getSource()!;
    source.getFeatures().forEach((feat: any) => {
      if (feat.get("fenceId") === f.id) feat.setStyle(v ? FENCE_DONE_STYLE : FENCE_DISABLED_STYLE);
    });
  } catch {
    /* ignore */
  }
}

/** 删除围栏（二次确认；正在编辑的目标先退出编辑） */
function removeFence(f: any) {
  Modal.confirm({
    title: t("olDemo.fenceDeleteConfirm"),
    okText: t("common.confirm"),
    cancelText: t("common.cancel"),
    okType: "danger",
    onOk: async () => {
      try {
        if (editingFence.value?.id === f.id) stopEditFence();
        await http.delete(`/geo/fence/${f.id}`);
        message.success(t("olDemo.fenceDeleted"));
        await loadFences();
      } catch {
        message.error(t("olDemo.fenceDeleteFail"));
      }
    }
  });
}

// ---------- 弹窗 ----------
const popupRef = ref<HTMLDivElement>();
const popupVisible = ref(false);
const popupPort = ref<any>(null);
let popupOverlay: Overlay | null = null;

function closePopup() {
  popupVisible.value = false;
}

// ---------- 地图组装 ----------
const mapRef = ref<HTMLDivElement>();
const mode = ref<"overview" | "cluster" | "heatmap" | "measure" | "fence">("overview");
let map: OlMap | null = null;
let portsLayer: VectorLayer<any>;
let routeLayer: VectorLayer<any>;
let clusterLayer: VectorLayer<any>;
let heatLayer: HeatmapLayer<any>;
let fenceLayer: VectorLayer<any>;
let fenceDraftLayer: VectorLayer<any>;
let measureLayer: VectorLayer<any>;

const modeDesc = computed(() => t(`olDemo.${mode.value}Desc`));

function applyMode() {
  const m = mode.value;
  portsLayer.setVisible(m === "overview");
  routeLayer.setVisible(m === "overview");
  clusterLayer.setVisible(m === "cluster");
  heatLayer.setVisible(m === "heatmap");
  drawLayer.setVisible(m === "measure");
  measureLayer.setVisible(m === "measure");
  fenceLayer.setVisible(m === "fence");
  fenceDraftLayer.setVisible(m === "fence");
  stopDraw();
  if (m === "measure") startDraw();
  if (m !== "overview") closePopup();
  if (m !== "fence") {
    stopFenceDraw();
    stopEditFence();
    // 离开围栏模式时同步清掉草稿面板状态：stopEditFence 已清空草稿层/draftFeature，
    // 若留着 pendingFence，切回模式会出现“保存无效”的僵尸草稿面板
    pendingFence.value = false;
    fenceName.value = "";
  }
}

watch(mode, applyMode);

function flyToPort(p: any) {
  map?.getView().animate({
    center: fromLonLat([p.lon, p.lat]),
    zoom: 11,
    duration: 800
  });
}

function resetView() {
  map?.getView().animate({
    center: fromLonLat([102.712251, 24.9]),
    zoom: 7,
    duration: 500
  });
}

// 测量模式提示“ESC 退出”：中止当前草图并结束绘制（Draw 的内部草图随交互移除消失）
function onDocKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && mode.value === "measure") stopDraw();
}

onMounted(() => {
  applyBasemap(); // 同步初始底图可见性（创建时统一隐藏）
  portsLayer = buildPortsLayer();
  routeLayer = buildRouteLayer();
  clusterLayer = buildClusterLayer();
  heatLayer = buildHeatmapLayer();
  buildFenceLayer();
  loadFences();
  buildMeasureLayer();
  loadMeasures(); // 从 sessionStorage 恢复历史测量

  map = new OlMap({
    target: mapRef.value,
    layers: [
      ...allBasemapLayers,
      routeLayer,
      portsLayer,
      clusterLayer,
      heatLayer,
      measureLayer,
      fenceLayer,
      fenceDraftLayer,
      drawLayer
    ],
    view: new View({
      center: fromLonLat([102.712251, 24.9]),
      zoom: 7,
      maxZoom: 18
    }),
    controls: defaultControls().extend([new ScaleLine({ units: "metric" })])
  });

  // 编辑围栏时双击顶点 = 删除该顶点（返回 false 阻断事件继续派发给 DoubleClickZoom，避免删点的同时地图缩放）
  map.on("dblclick", (e: any) => {
    if (mode.value === "fence" && editingFence.value) {
      removeDraftVertex(e.pixel);
      return false;
    }
  });

  popupOverlay = new Overlay({
    element: popupRef.value,
    autoPan: { animation: { duration: 250 } },
    positioning: "bottom-center",
    offset: [0, -14]
  });
  map.addOverlay(popupOverlay);

  // 点击要素：口岸 → 详情弹窗；聚合 → 飞行放大展开
  map.on("click", (e: any) => {
    const hit = map!.forEachFeatureAtPixel(e.pixel, (f: any) => f);
    if (!hit) {
      closePopup();
      return;
    }
    const port = hit.get("port");
    if (port) {
      popupPort.value = port;
      popupOverlay!.setPosition(e.coordinate);
      popupVisible.value = true;
      return;
    }
    const features = hit.get("features");
    if (features && features.length > 1) {
      const extent = features
        .map((f: any) => (f.getGeometry() as Point).getExtent())
        .reduce((acc: number[], cur: number[]) => {
          acc[0] = Math.min(acc[0], cur[0]);
          acc[1] = Math.min(acc[1], cur[1]);
          acc[2] = Math.max(acc[2], cur[2]);
          acc[3] = Math.max(acc[3], cur[3]);
          return acc;
        }, [Infinity, Infinity, -Infinity, -Infinity]);
      map!.getView().fit(extent, { maxZoom: 13, duration: 500, padding: [60, 60, 60, 60] });
    }
  });

  // 悬停指针反馈
  map.on("pointermove", (e: any) => {
    if (!mapRef.value) return;
    const hit = map!.hasFeatureAtPixel(e.pixel, {
      layerFilter: (l: any) => [portsLayer, clusterLayer, routeLayer].includes(l)
    });
    mapRef.value.style.cursor = hit ? "pointer" : "";
  });

  applyMode();

  // 开发调试句柄（仅 dev 构建），供控制台/自动化测试定位地图内部状态
  if (import.meta.env.DEV) {
    (window as any).__olDemoMap = map;
  }

  document.addEventListener("keydown", onDocKeydown);
});

onBeforeUnmount(() => {
  stopDraw();
  document.removeEventListener("keydown", onDocKeydown);
  map?.setTarget(null);
  map = null;
});
</script>

<style scoped lang="scss">
.ol-demo {
  height: calc(100vh - 120px);
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 12px;
  background: #fff;
  border-radius: 6px;
  padding: 14px;
}
.ol-panel {
  overflow-y: auto;
  border-right: 1px solid #e8e8e8;
  padding-right: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  .op-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: #00599c;
    letter-spacing: 1px;
  }
  .op-label {
    font-size: 12px;
    color: #666;
    margin-bottom: 8px;
  }
  .op-basemap,
  .op-modes {
    display: flex;
    :deep(.a-radio-button-wrapper) {
      flex: 1;
      text-align: center;
      padding: 3px 0;
    }
  }
  .op-modes {
    flex-wrap: wrap;
    :deep(.a-radio-button-wrapper) {
      flex: 1 0 50%;
    }
  }
  .op-tip {
    margin-top: 6px;
    font-size: 11px;
    line-height: 1.6;
    color: #b28a00;
    background: #fdf6e7;
    border-radius: 4px;
    padding: 6px 8px;
  }
  .op-desc {
    margin-top: 8px;
    font-size: 12px;
    line-height: 1.7;
    color: #8a94a2;
  }
  .op-ports {
    flex: 1;
    min-height: 0;
  }
  .op-port {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    margin-bottom: 6px;
    border: 1px solid #e8e8e8;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.15s;
    &:hover {
      border-color: #00599c;
      background: #f0f7ff;
    }
    .op-port-name {
      font-size: 13px;
      color: #16283c;
      font-weight: 500;
    }
    .op-port-city {
      flex: 1;
      font-size: 11px;
      color: #999;
    }
    .op-port-code {
      margin-right: 0;
      transform: scale(0.85);
    }
  }
  .op-note {
    margin-top: auto;
    font-size: 11px;
    color: #bbb;
    text-align: center;
  }
  .op-fence-draft {
    margin-bottom: 4px;
    .op-fence-draft-title {
      font-size: 12px;
      font-weight: 600;
      color: #8a6d00;
      margin-bottom: 8px;
    }
    .op-fence-actions {
      margin-top: 8px;
      display: flex;
      :deep(.a-button) {
        flex: 1;
      }
    }
  }
  .op-fence-list-label {
    margin-top: 12px;
  }
  .op-fence-list {
    max-height: 260px;
    overflow-y: auto;
  }
  .op-measure-list-label {
    margin-top: 12px;
  }
  .op-measure-list {
    max-height: 240px;
    overflow-y: auto;
  }
  .op-measure {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    margin-bottom: 6px;
    border: 1px solid #f1d3cf;
    background: #fffaf9;
    border-radius: 4px;
    .om-tag {
      margin-right: 0;
      transform: scale(0.85);
    }
    .om-value {
      flex: 1;
      min-width: 0;
      font-size: 12px;
      color: #e5563f;
      font-family: Consolas, monospace;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .om-time {
      font-size: 10px;
      color: #bbb;
      font-family: Consolas, monospace;
    }
    .om-del {
      color: #bbb;
      cursor: pointer;
      font-size: 13px;
      &:hover {
        color: #e5563f;
      }
    }
  }
  .op-fence {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    margin-bottom: 6px;
    border: 1px solid #f0e2b6;
    background: #fffdf2;
    border-radius: 4px;
    &.editing {
      border-color: #f5c518;
      box-shadow: 0 0 0 1px rgba(245, 197, 24, 0.4);
    }
    &.disabled {
      border-color: #e8e8e8;
      background: #fafafa;
      .of-name {
        color: #999;
        text-decoration: line-through;
      }
    }
    .of-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      .of-name {
        font-size: 12px;
        color: #16283c;
        font-weight: 500;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .of-time {
        font-size: 10px;
        color: #bbb;
        font-family: Consolas, monospace;
      }
    }
    .of-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      .of-edit,
      .of-del {
        color: #bbb;
        cursor: pointer;
        font-size: 13px;
        &:hover {
          color: #00599c;
        }
      }
      .of-del:hover {
        color: #e5563f;
      }
    }
  }
}
.ol-map-wrap {
  position: relative;
  min-height: 0;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #e8e8e8;
}
.ol-map {
  width: 100%;
  height: 100%;
}
.ol-popup {
  position: relative;
  min-width: 210px;
  background: #fff;
  border: 1px solid #d9e6f2;
  border-radius: 6px;
  box-shadow: 0 6px 18px rgba(22, 40, 60, 0.18);
  padding: 12px 14px;
  font-size: 12px;
  &::before {
    content: "";
    position: absolute;
    left: 50%;
    bottom: -6px;
    width: 10px;
    height: 10px;
    background: #fff;
    border-right: 1px solid #d9e6f2;
    border-bottom: 1px solid #d9e6f2;
    transform: translateX(-50%) rotate(45deg);
  }
  .ol-popup-close {
    position: absolute;
    right: 6px;
    top: 6px;
    border: none;
    background: transparent;
    color: #999;
    cursor: pointer;
    font-size: 12px;
    &:hover {
      color: #e5563f;
    }
  }
  .ol-popup-title {
    font-size: 14px;
    font-weight: 600;
    color: #16283c;
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
    .ol-popup-code {
      margin-right: 0;
      transform: scale(0.85);
    }
  }
  .ol-popup-row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 3px 0;
    color: #8a94a2;
    b {
      color: #16283c;
    }
  }
}
:global(.ol-measure-tip) {
  background: rgba(229, 86, 63, 0.92);
  color: #fff;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 3px;
  white-space: nowrap;
}
:deep(.ol-control) {
  button {
    background: rgba(255, 255, 255, 0.92);
    color: #16283c;
    &:hover {
      background: #f0f7ff;
    }
  }
}
</style>
