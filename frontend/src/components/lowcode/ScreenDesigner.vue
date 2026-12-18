<template>
  <div class="screen-designer">
    <!-- 左栏 部件库 -->
    <div class="sd-palette">
      <div class="sd-panel-title">{{ t("screenDesigner.paletteTitle") }}</div>
      <div
        v-for="wt in WIDGET_TYPES"
        :key="wt.type + (wt.ct || '')"
        class="palette-item"
        draggable="true"
        @dragstart="onPaletteDragstart(wt.type, $event, wt.ct)"
      >
        <component :is="wt.icon" class="pi-icon" />
        <span>{{ widgetTypeLabel(wt.type, wt.ct) }}</span>
      </div>
      <div class="palette-tip">
        {{ t("screenDesigner.dragAnywhereTip") }}<br />{{ t("screenDesigner.dragResizeTip") }}
      </div>
    </div>

    <!-- 中栏 画布（1920×1080 设计稿，等比缩放） -->
    <div class="sd-canvas-outer" ref="outerRef" tabindex="0" @keydown="onKeydown">
      <!-- 栅格吸附开关（悬浮在画布右上角，不占布局） -->
      <div class="sd-snap-ctrl">
        <span>{{ t("screenDesigner.snapGrid") }}</span>
        <a-switch v-model:checked="snapEnabled" size="small" />
      </div>
      <div
        class="sd-canvas"
        :style="canvasStyle"
        @dragover.prevent="onCanvasDragover"
        @drop.prevent="onCanvasDrop"
        @mousedown.self="selectedKey = ''"
      >
        <div
          v-for="it in items"
          :key="it.key"
          class="sd-item"
          :class="{ selected: it.key === selectedKey }"
          :style="{
            left: it.x + 'px', top: it.y + 'px',
            width: it.w + 'px', height: it.h + 'px',
            zIndex: 10
          }"
          @mousedown.stop="onItemMousedown(it, $event)"
        >
          <!-- 部件内容（统一卡片外壳） -->
          <ScreenItemCard
            :item="it"
            :interactive="true"
            @remove="removeItem(it.key)"
          />
          <div class="sd-tag">{{ it.type }}</div>
          <!-- 缩放手柄 -->
          <div
            v-if="it.key === selectedKey"
            class="sd-resize"
            @mousedown.stop="onResizeMousedown(it, $event)"
          ></div>
          <!-- 删除 -->
          <button
            v-if="it.key === selectedKey"
            class="sd-del"
            @mousedown.stop
            @click="removeItem(it.key)"
          >
            ✕
          </button>
        </div>
        <div v-if="!items.length" class="sd-empty">{{ t("screenDesigner.emptyCanvas") }}</div>
      </div>
    </div>

    <!-- 右栏 属性面板 -->
    <div class="sd-props">
      <div class="sd-panel-title">{{ t("screenDesigner.propsTitle") }}</div>
      <template v-if="selectedItem">
        <div class="prop-row4">
          <div class="prop-cell"><label>{{ t("screenDesigner.x") }}</label><a-input-number v-model:value="selectedItem.x" size="small" /></div>
          <div class="prop-cell"><label>{{ t("screenDesigner.y") }}</label><a-input-number v-model:value="selectedItem.y" size="small" /></div>
          <div class="prop-cell"><label>{{ t("screenDesigner.width") }}</label><a-input-number v-model:value="selectedItem.w" size="small" /></div>
          <div class="prop-cell"><label>{{ t("screenDesigner.height") }}</label><a-input-number v-model:value="selectedItem.h" size="small" /></div>
        </div>

        <template v-if="['text', 'richtext'].includes(selectedItem.type)">
          <div class="prop-item">
            <label>{{ selectedItem.type === "text" ? t("screenDesigner.textContent") : t("screenDesigner.richtextHtml") }}</label>
            <a-textarea
              v-model:value="selectedItem.content"
              :rows="selectedItem.type === 'richtext' ? 5 : 2"
              size="small"
              :placeholder="t('screenDesigner.contentPlaceholder')"
            />
          </div>
        </template>

        <template v-if="['image', 'crop'].includes(selectedItem.type)">
          <div class="prop-item">
            <label>{{ t("screenDesigner.imageAsset") }}</label>
            <a-upload
              accept="image/*"
              :show-upload-list="false"
              :before-upload="(f: any) => onFilePick(f, selectedItem)"
            >
              <a-button size="small"><cloud-upload-outlined /> {{ selectedItem.type === 'crop' ? t("screenDesigner.uploadImageCrop") : t("screenDesigner.uploadImage") }}</a-button>
            </a-upload>
          </div>
        </template>

        <template v-if="selectedItem.type === 'chart'">
          <div class="prop-item">
            <label>{{ t("screenDesigner.dataSource") }}</label>
            <a-select
              v-model:value="selectedItem.source"
              size="small"
              allow-clear
              :placeholder="t('screenDesigner.demoDataPlaceholder')"
              :options="compatibleSources.map((s) => ({ label: s.label, value: s.key }))"
            />
          </div>
          <div class="prop-item" v-if="selectedItem.source">
            <label>{{ t("screenDesigner.metric") }}</label>
            <a-select
              v-model:value="selectedItem.metric"
              size="small"
              :options="activeSourceMetrics"
              :placeholder="t('screenDesigner.metricPlaceholder')"
            />
          </div>
          <div class="prop-item" v-if="!selectedItem.source">
            <label style="color:#999">{{ t("screenDesigner.demoDataTip") }}</label>
          </div>
        </template>

        <div class="prop-item">
          <label>{{ t("screenDesigner.quickLayout") }}</label>
          <div class="align-row">
            <a-button size="small" @click="alignItem('hcenter')">{{ t("screenDesigner.hcenter") }}</a-button>
            <a-button size="small" @click="alignItem('vcenter')">{{ t("screenDesigner.vcenter") }}</a-button>
            <a-button size="small" @click="alignItem('fill')">{{ t("screenDesigner.fill") }}</a-button>
          </div>
        </div>

        <div v-if="selectedItem.type === 'chart'" class="prop-item">
          <label>{{ t("screenDesigner.chartType") }}</label>
          <a-select
            v-model:value="selectedItem.chartType"
            size="small"
            :options="CHART_WIDGETS.map((c) => ({ label: widgetTypeLabel('chart', c.ct), value: c.ct }))"
            :placeholder="t('screenDesigner.chartTypePlaceholder')"
          />
        </div>

        <div v-if="selectedItem.type === 'video'" class="prop-item">
          <label>{{ t("screenDesigner.videoSeed") }}</label>
          <a-input-number v-model:value="selectedItem.seed" size="small" :min="1" :placeholder="t('screenDesigner.seedPlaceholder')" />
        </div>

        <a-button danger size="small" block @click="removeItem(selectedItem.key)">
          {{ t("screenDesigner.deleteWidget") }}
        </a-button>
      </template>
      <div v-else class="sd-empty-props">
        {{ t("screenDesigner.propsEmpty") }}<br />{{ t("screenDesigner.resizeTip") }}
      </div>
    </div>

    <!-- 裁剪弹窗（cropperjs） -->
    <a-modal
      v-model:visible="cropOpen"
      :title="t('screenDesigner.cropTitle')"
      width="760px"
      :footer="null"
      destroy-on-close
    >
      <div class="crop-wrap">
        <img ref="cropImgRef" :src="cropSrc" class="crop-img" />
      </div>
      <div class="crop-actions">
        <span class="crop-tip">{{ t("screenDesigner.cropTip") }}</span>
        <a-button type="primary" size="small" @click="confirmCrop">{{ t("screenDesigner.confirmCrop") }}</a-button>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CloudUploadOutlined } from "@ant-design/icons-vue";
import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";
import ScreenItemCard from "./ScreenItemCard.vue";
import { CHART_SOURCES } from "@/utils/chartDataSources";

const { t } = useI18n();

interface ScreenItem {
  key: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  content?: string;
  chartType?: string;
  seed?: number;
  source?: string;
  metric?: string;
}

const props = defineProps<{ name: string }>();
const emit = defineEmits<{ (e: "update:name", v: string): void }>();
void props;
void emit;

// ---------- 部件类型（label 走 i18n：widgetType.*） ----------
const CHART_WIDGETS = [
  { ct: "line", icon: "LineChartOutlined" },
  { ct: "bar", icon: "BarChartOutlined" },
  { ct: "pie", icon: "PieChartOutlined" },
  { ct: "scatter", icon: "DotChartOutlined" },
  { ct: "radar", icon: "RadarChartOutlined" },
  { ct: "gauge", icon: "DashboardOutlined" },
  { ct: "funnel", icon: "FunnelPlotOutlined" },
  { ct: "candlestick", icon: "StockOutlined" },
  { ct: "heatmap", icon: "HeatMapOutlined" },
  { ct: "sankey", icon: "ClusterOutlined" },
  { ct: "gantt", icon: "BarsOutlined" }
];
const WIDGET_TYPES: { type: string; icon: string; ct?: string }[] = [
  { type: "text", icon: "FontSizeOutlined" },
  { type: "video", icon: "VideoCameraOutlined" },
  { type: "clock", icon: "ClockCircleOutlined" },
  ...CHART_WIDGETS.map((c) => ({ type: "chart", icon: c.icon, ct: c.ct }))
];

/** 部件展示名：图表部件按 chartType（ct）命中，其余按 type */
function widgetTypeLabel(type: string, ct?: string) {
  return t(`widgetType.${ct || type}`);
}


// ---------- 画布（1920×1080 设计稿等比缩放） ----------
const DESIGN_W = 1920;
const DESIGN_H = 1080;
const outerRef = ref<HTMLDivElement>();
const scale = ref(1);
const offset = reactive({ x: 0, y: 0 });
const canvasStyle = computed(() => ({
  width: DESIGN_W + "px",
  height: DESIGN_H + "px",
  transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale.value})`,
  transformOrigin: "top left"
}));

let ro: ResizeObserver | null = null;
function updateScale() {
  const el = outerRef.value;
  if (!el) return;
  scale.value = Math.min(el.clientWidth / DESIGN_W, el.clientHeight / DESIGN_H);
  offset.x = (el.clientWidth - DESIGN_W * scale.value) / 2;
  offset.y = (el.clientHeight - DESIGN_H * scale.value) / 2;
}

// ---------- 部件状态 ----------
const items = ref<ScreenItem[]>([]);
const selectedKey = ref("");
const selectedItem = computed(() => items.value.find((i) => i.key === selectedKey.value) || null);

/** 当前图表类型可用的数据来源 */
const compatibleSources = computed(() => {
  const ct = selectedItem.value?.chartType || "bar";
  return CHART_SOURCES.filter((s) => s.types.includes(ct));
});
const activeSourceMetrics = computed(() => {
  const src = CHART_SOURCES.find((s) => s.key === selectedItem.value?.source);
  return (src?.metrics || []).map((m) => ({ label: m.label, value: m.key }));
});
// 切换数据来源时，指标重置为该来源的第一项
watch(() => selectedItem.value?.source, (src) => {
  const def = CHART_SOURCES.find((s) => s.key === src)?.metrics[0]?.key;
  if (def) selectedItem.value.metric = def;
});

function clampX(v: number, w: number) {
  return Math.max(0, Math.min(DESIGN_W - w, v));
}
function clampY(v: number, h: number) {
  return Math.max(0, Math.min(DESIGN_H - h, v));
}

// ---------- 栅格吸附开关：开=拖拽/缩放对齐可视栅格（32px，与背景点阵一致），关=自由拖拽 ----------
const GRID = 32;
const snapEnabled = ref(true);
function snap(v: number) {
  // 关闭时也取整，避免 scale 换算出小数像素
  return snapEnabled.value ? Math.round(v / GRID) * GRID : Math.round(v);
}

function newItem(type: string, x: number, y: number, chartType = "bar"): ScreenItem {
  const key = `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const base: Record<string, any> = {
    text: { w: 260, h: 64, content: t("screenDesigner.textDefault") },
    richtext: { w: 420, h: 180, content: t("screenDesigner.richtextDefault") },
    chart: { w: 480, h: 300, chartType },
    image: { w: 320, h: 220, content: "" },
    crop: { w: 320, h: 240, content: "" },
    video: { w: 420, h: 260, seed: Math.floor(Math.random() * 8) + 1 },
    clock: { w: 280, h: 140 }
  };
  const d = base[type] || { w: 240, h: 120 };
  return { key, type, x: snap(clampX(x, d.w)), y: snap(clampY(y, d.h)), w: d.w, h: d.h, ...d };
}

function removeItem(key: string) {
  items.value = items.value.filter((i) => i.key !== key);
  if (selectedKey.value === key) selectedKey.value = "";
}

// ---------- 拖拽移动 / 缩放（指针事件，坐标除以 scale） ----------
let dragState: {
  mode: "move" | "resize";
  key: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
} | null = null;

function onItemMousedown(item: ScreenItem, e: MouseEvent) {
  if (e.button !== 0) return;
  selectedKey.value = item.key;
  dragState = {
    mode: "move",
    key: item.key,
    startX: e.clientX,
    startY: e.clientY,
    origX: item.x,
    origY: item.y,
    origW: item.w,
    origH: item.h
  };
  bindPointer();
}

function onResizeMousedown(item: ScreenItem, e: MouseEvent) {
  if (e.button !== 0) return;
  selectedKey.value = item.key;
  dragState = {
    mode: "resize",
    key: item.key,
    startX: e.clientX,
    startY: e.clientY,
    origX: item.x,
    origY: item.y,
    origW: item.w,
    origH: item.h
  };
  bindPointer();
}

function bindPointer() {
  document.addEventListener("pointermove", onPointermove);
  document.addEventListener("pointerup", onPointerup);
}

function onPointermove(e: PointerEvent) {
  if (!dragState || !scale.value) return;
  const dx = (e.clientX - dragState.startX) / scale.value;
  const dy = (e.clientY - dragState.startY) / scale.value;
  const it = items.value.find((i) => i.key === dragState!.key);
  if (!it) return;
  if (dragState.mode === "move") {
    it.x = snap(clampX(dragState.origX + dx, it.w));
    it.y = snap(clampY(dragState.origY + dy, it.h));
  } else {
    it.w = Math.max(120, snap(dragState.origW + dx));
    it.h = Math.max(80, snap(dragState.origH + dy));
  }
}

function onPointerup() {
  dragState = null;
  document.removeEventListener("pointermove", onPointermove);
  document.removeEventListener("pointerup", onPointerup);
}

/** 快捷布局：水平居中 / 垂直居中 / 铺满画布 */
function alignItem(mode: "hcenter" | "vcenter" | "fill") {
  const it = selectedItem.value;
  if (!it) return;
  if (mode === "hcenter") it.x = snap((DESIGN_W - it.w) / 2);
  else if (mode === "vcenter") it.y = snap((DESIGN_H - it.h) / 2);
  else {
    it.x = 0;
    it.y = 0;
    it.w = DESIGN_W;
    it.h = DESIGN_H;
  }
}

function onKeydown(e: KeyboardEvent) {
  // 焦点在输入框时忽略删除键
  const tag = (e.target as HTMLElement)?.tagName;
  if (["INPUT", "TEXTAREA"].includes(tag)) return;
  if ((e.key === "Delete" || e.key === "Backspace") && selectedKey.value) {
    removeItem(selectedKey.value);
  }
}

// ---------- 部件库拖入（HTML5 DnD） ----------
function onPaletteDragstart(type: string, e: DragEvent, chartType?: string) {
  e.dataTransfer?.setData("lowcode-widget", chartType ? `${type}:${chartType}` : type);
  e.dataTransfer!.effectAllowed = "copy";
}

function onCanvasDragover(e: DragEvent) {
  e.preventDefault();
  e.dataTransfer!.dropEffect = "copy";
}

function onCanvasDrop(e: DragEvent) {
  e.preventDefault();
  const raw = e.dataTransfer?.getData("lowcode-widget") || "";
  const [type, chartType] = raw.split(":");
  if (!type) return;
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = snap((e.clientX - rect.left) / scale.value);
  const y = snap((e.clientY - rect.top) / scale.value);
  const item = newItem(type, x, y, chartType);
  items.value.push(item);
  selectedKey.value = item.key;
}

// ---------- 图片上传 / 裁剪 ----------
const cropOpen = ref(false);
const cropSrc = ref("");
const cropImgRef = ref<HTMLImageElement>();
let cropper: Cropper | null = null;
let cropTargetKey = "";

function onFilePick(file: any, item: ScreenItem) {
  const reader = new FileReader();
  reader.onload = () => {
    const dataURL = reader.result as string;
    if (item.type === "crop") {
      cropTargetKey = item.key;
      cropSrc.value = dataURL;
      cropOpen.value = true;
    } else {
      item.content = dataURL;
    }
  };
  reader.readAsDataURL(file);
  return false; // 阻止 a-upload 自动上传
}

watch(cropOpen, async (open) => {
  if (open) {
    await nextTick();
    if (cropImgRef.value) {
      cropper = new Cropper(cropImgRef.value, {
        viewMode: 1,
        autoCropArea: 0.8,
        background: false
      });
    }
  } else {
    cropper?.destroy();
    cropper = null;
  }
});

function confirmCrop() {
  const it = items.value.find((i) => i.key === cropTargetKey);
  const dataURL = cropper?.getCroppedCanvas({ maxWidth: 1600 })?.toDataURL("image/png");
  if (it && dataURL) it.content = dataURL;
  cropOpen.value = false;
}

// ---------- 对外接口 ----------
function getSchema() {
  return { mode: "screen", title: props.name, items: items.value };
}

function loadSchema(schema: any) {
  items.value = schema?.items || [];
  selectedKey.value = "";
}

defineExpose({ getSchema, loadSchema });

onMounted(() => {
  updateScale();
  ro = new ResizeObserver(updateScale);
  ro.observe(outerRef.value!);
});

onBeforeUnmount(() => {
  ro?.disconnect();
  ro = null;
  cropper?.destroy();
  cropper = null;
});

</script>

<style scoped lang="scss">
.screen-designer {
  height: 100%;
  display: grid;
  grid-template-columns: 190px 1fr 280px;
  gap: 10px;
  min-height: 0;
}
.sd-palette,
.sd-props {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  padding: 12px;
  overflow-y: auto;
}
.sd-panel-title {
  font-size: 13px;
  color: #00599c;
  letter-spacing: 1px;
  margin-bottom: 10px;
}
.palette-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  margin-bottom: 8px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  color: #333;
  font-size: 12px;
  cursor: grab;
  transition: all 0.15s;
  &:hover {
    border-color: #00599c;
    background: #f0f7ff;
    color: #16283c;
  }
  &:active {
    cursor: grabbing;
  }
  .pi-icon {
    color: #00599c;
  }
}
.palette-tip {
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: #bbb;
  text-align: center;
}
.sd-canvas-outer {
  position: relative;
  background: #041a2e;
  border: 1px solid rgba(0, 136, 240, 0.4);
  border-radius: 6px;
  overflow: hidden;
  min-height: 0;
  outline: none;
  &:focus {
    border-color: #35c6ff;
  }
  .sd-snap-ctrl {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
    font-size: 12px;
    color: rgba(220, 240, 255, 0.85);
    background: rgba(4, 26, 46, 0.72);
    border: 1px solid rgba(0, 136, 240, 0.35);
    border-radius: 14px;
    backdrop-filter: blur(2px);
    user-select: none;
  }
}
.sd-canvas {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  background:
    radial-gradient(circle at 2px 2px, rgba(53, 198, 255, 0.18) 1px, transparent 1.5px) 0 0 / 32px 32px,
    linear-gradient(165deg, #062038 0%, #041a2e 100%);
  .sd-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(159, 212, 255, 0.4);
    font-size: 16px;
    letter-spacing: 2px;
  }
}
.sd-item {
  position: absolute;
  border: 1px solid rgba(53, 198, 255, 0.55);
  background: rgba(8, 42, 74, 0.85);
  cursor: move;
  overflow: hidden;
  &.selected {
    border-color: #ffd04b;
    box-shadow: 0 0 12px rgba(255, 208, 75, 0.45);
    .sd-resize,
    .sd-del {
      display: flex;
    }
  }
  .sd-item-body {
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .sd-text {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    padding: 4px 8px;
    font-size: 14px;
    color: rgba(220, 240, 255, 0.95);
    overflow: hidden;
  }
  .sd-richtext {
    width: 100%;
    height: 100%;
    padding: 6px 10px;
    font-size: 13px;
    color: rgba(220, 240, 255, 0.9);
    overflow: hidden;
    :deep(h1), :deep(h2), :deep(h3) {
      color: #35c6ff;
      margin: 0 0 6px;
    }
    :deep(p) {
      margin: 0 0 4px;
    }
  }
  .sd-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .sd-img.card {
    border-radius: 4px;
  }
  .sd-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 12px;
    color: rgba(159, 212, 255, 0.55);
  }
  .sd-tag {
    position: absolute;
    left: 4px;
    top: 2px;
    font-size: 9px;
    color: rgba(53, 198, 255, 0.5);
    pointer-events: none;
    font-family: Consolas, monospace;
  }
  .sd-resize {
    display: none;
    position: absolute;
    right: -3px;
    bottom: -3px;
    width: 12px;
    height: 12px;
    background: #ffd04b;
    border: 1px solid #062038;
    border-radius: 2px;
    cursor: nwse-resize;
    z-index: 3;
  }
  .sd-del {
    display: none;
    position: absolute;
    right: 2px;
    top: 2px;
    width: 18px;
    height: 18px;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    color: #fff;
    background: rgba(229, 72, 77, 0.9);
    border: none;
    border-radius: 3px;
    cursor: pointer;
    z-index: 3;
  }
}
.sd-props {
  .sd-empty-props {
    font-size: 12px;
    line-height: 1.8;
    color: #999;
  }
  .align-row {
    display: flex;
    gap: 6px;
  }
  .prop-row4 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-bottom: 14px;
    .prop-cell label {
      display: block;
      font-size: 11px;
      color: #666;
      margin-bottom: 2px;
    }
  }
  .prop-item {
    margin-bottom: 14px;
    label {
      display: block;
      font-size: 11px;
      color: #666;
      margin-bottom: 4px;
    }
  }
}
.crop-wrap {
  max-height: 480px;
  overflow: hidden;
  .crop-img {
    max-width: 100%;
    display: block;
  }
}
.crop-actions {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  .crop-tip {
    font-size: 12px;
    color: #999;
  }
}
</style>
