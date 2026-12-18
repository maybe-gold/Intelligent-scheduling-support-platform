<template>
  <div class="google-map" :class="{ picking }">
    <!-- 地图容器 -->
    <div ref="mapRef" class="gmap-container"></div>

    <!-- 大屏色调叠加层 -->
    <div class="gmap-tint"></div>

    <!-- 坐标拾取工具 -->
    <div class="map-picker">
      <button class="mp-btn" :class="{ active: picking }" title="拾取坐标" @click="toggle">
        <aim-outlined />
      </button>
      <div v-if="picking && picked" class="mp-readout">
        <span class="mp-val">lng {{ picked.lng }}</span>
        <span class="mp-val">lat {{ picked.lat }}</span>
        <button class="mp-copy" @click.stop="copy">{{ copied ? "已复制" : "复制" }}</button>
      </div>
      <div v-else-if="picking" class="mp-readout">点击地图取坐标</div>
    </div>

    <!-- 未配置密钥时的引导卡 -->
    <div v-if="!ready" class="gmap-guide">
      <div class="gg-icon"><global-outlined /></div>
      <div class="gg-title">{{ loadError || "接入 Google 卫星影像" }}</div>
      <div class="gg-desc">
        {{ loadError
          ? "当前网络无法访问 Google 地图服务资源，请检查网络连接后重试；其余功能不受影响"
          : "请在 frontend/.env 配置 VITE_GOOGLE_MAP_KEY 后重启 dev" }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Google 卫星大屏（国际部署）：官方 JS API 动态加载（零 npm 依赖）
// - HYBRID 卫星混合图层，中心昆明市
// - 8 口岸自定义 OverlayView：脉冲标注 + 名称 + 点击进入国门大屏
// - 密钥只从配置读取：frontend/.env 的 VITE_GOOGLE_MAP_KEY
import { AimOutlined, GlobalOutlined } from "@ant-design/icons-vue";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { GOOGLE_MAP_KEY, MAP_CENTER, MAP_ZOOM } from "@/config/map";
import { useCoordPicker } from "@/hooks/useCoordPicker";
import portsData from "@/assets/geo/ports.json";

const emit = defineEmits<{ (e: "select", code: string): void }>();
const router = useRouter();
const { picking, picked, copied, toggle, pick, copy } = useCoordPicker();
const MAIN_PORT = "XSMG";

const mapRef = ref<HTMLDivElement>();
const ready = ref(false);
const loadError = ref("");

let map: any = null;
let overlay: any = null;
let polylines: any[] = [];
let resizeOb: ResizeObserver | null = null;

/** 动态注入 Google JS API（callback 模式） */
function loadGoogleScript(key: string): Promise<void> {
  const w = window as any;
  if (w.google?.maps) return Promise.resolve();
  return new Promise((resolve, reject) => {
    w.__gmapReady = () => resolve();
    const s = document.createElement("script");
    s.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
      `&language=zh-CN&region=CN&callback=__gmapReady&loading=async`;
    s.async = true;
    s.onerror = () => reject(new Error("google maps script load failed"));
    document.head.appendChild(s);
  });
}

/** 8 口岸自定义叠加层：脉冲标注 + 名称，随地图投影移动 */
function createPortsOverlay(ports: any[]): any {
  const google = (window as any).google;

  class PortsOverlay extends google.maps.OverlayView {
    divEl_: HTMLDivElement | null = null;
    ports_: any[];
    constructor(ports: any[]) {
      super();
      this.ports_ = ports;
      this.setMap(map);
    }
    onAdd() {
      const div = document.createElement("div");
      div.className = "gm-ports";
      for (const p of this.ports_) {
        const el = document.createElement("div");
        el.className = "gm-marker";
        el.innerHTML = `<span class="gp-pulse"></span><span class="gp-label">${p.name}</span>`;
        el.addEventListener("click", () => {
          if (picking.value) return; // 拾取模式下不触发点位跳转
          emit("select", p.code);
          router.push({ path: "/voucher/gateway", query: { port: p.code } });
        });
        el.dataset.lng = String(p.lon);
        el.dataset.lat = String(p.lat);
        div.appendChild(el);
      }
      this.divEl_ = div;
      this.getPanes().overlayMouseTarget.appendChild(div);
      this.draw();
    }
    draw() {
      const proj = this.getProjection();
      if (!proj || !this.divEl_) return;
      this.divEl_.querySelectorAll<HTMLElement>(".gm-marker").forEach((el) => {
        const ll = new google.maps.LatLng(Number(el.dataset.lat), Number(el.dataset.lng));
        const pt = proj.fromLatLngToDivPixel(ll);
        if (pt) {
          el.style.left = pt.x + "px";
          el.style.top = pt.y + "px";
        }
      });
    }
    onRemove() {
      this.divEl_?.remove();
      this.divEl_ = null;
    }
  }
  return new PortsOverlay(ports);
}

function initMap() {
  const google = (window as any).google;
  if (!google?.maps || !mapRef.value) return;

  map = new google.maps.Map(mapRef.value, {
    center: { lat: MAP_CENTER.lat, lng: MAP_CENTER.lng },
    zoom: MAP_ZOOM,
    mapTypeId: "hybrid", // 卫星 + 地名注记
    disableDefaultUI: true,
    zoomControl: true,
    scaleControl: true,
    clickableIcons: false,
    streetViewControl: false
  });

  const ports = portsData as any[];
  const main = ports.find((p) => p.code === MAIN_PORT)!;

  // 主口岸 → 各口岸装饰连线
  for (const p of ports) {
    if (p.code === MAIN_PORT) continue;
    const line = new google.maps.Polyline({
      path: [
        { lat: main.lat, lng: main.lon },
        { lat: p.lat, lng: p.lon }
      ],
      strokeColor: "#35c6ff",
      strokeOpacity: 0.55,
      strokeWeight: 1,
      clickable: false
    });
    line.setMap(map);
    polylines.push(line);
  }

  // 口岸脉冲标注
  overlay = createPortsOverlay(ports);

  // 容器尺寸变化时通知 Google 重排
  resizeOb = new ResizeObserver(() => {
    try {
      google.maps.event.trigger(map, "resize");
    } catch {
      /* ignore */
    }
  });
  resizeOb.observe(mapRef.value);

  // 坐标拾取：地图点击读取经纬度
  map.addListener("click", (e: any) => {
    if (picking.value && e.latLng) pick(e.latLng.lng(), e.latLng.lat());
  });

  ready.value = true;
}

function destroyMap() {
  resizeOb?.disconnect();
  resizeOb = null;
  overlay?.setMap(null);
  overlay = null;
  for (const line of polylines) line.setMap(null);
  polylines = [];
  map = null;
}

onMounted(() => {
  if (!GOOGLE_MAP_KEY) {
    loadError.value = "";
    return; // 引导卡提示配置 .env
  }
  loadGoogleScript(GOOGLE_MAP_KEY)
    .then(() => initMap())
    .catch(() => {
      loadError.value = "Google 地图服务暂时无法访问";
    });
});

onBeforeUnmount(destroyMap);
</script>

<style scoped lang="scss">
.google-map {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  .gmap-container {
    width: 100%;
    height: 100%;
    background: #061424;
  }
  .gmap-tint {
    position: absolute;
    inset: 0;
    z-index: 900;
    pointer-events: none;
    background:
      radial-gradient(120% 90% at 50% 40%, rgba(6, 32, 56, 0.05), rgba(4, 16, 30, 0.4)),
      linear-gradient(180deg, rgba(6, 32, 56, 0.25), transparent 30%, transparent 70%, rgba(6, 32, 56, 0.35));
  }
  &.picking .gmap-container {
    cursor: crosshair;
  }
  .map-picker {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 950;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    .mp-btn {
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      cursor: pointer;
      color: #9fd4ff;
      background: rgba(6, 42, 71, 0.85);
      border: 1px solid rgba(0, 136, 240, 0.45);
      transition: all 0.2s;
      &:hover,
      &.active {
        color: #fff;
        border-color: #35c6ff;
        background: rgba(0, 90, 160, 0.9);
      }
    }
    .mp-readout {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 12px;
      color: #d5f2ff;
      background: rgba(6, 42, 71, 0.9);
      border: 1px solid rgba(0, 136, 240, 0.45);
      backdrop-filter: blur(3px);
      .mp-val {
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.5px;
      }
      .mp-copy {
        padding: 2px 8px;
        font-size: 11px;
        color: #062038;
        background: #35c6ff;
        border: none;
        border-radius: 3px;
        cursor: pointer;
        &:hover {
          filter: brightness(1.1);
        }
      }
    }
  }
  .gmap-guide {
    position: absolute;
    inset: 0;
    z-index: 940;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    pointer-events: none;
    background: radial-gradient(700px 320px at 50% 45%, rgba(0, 90, 160, 0.28), rgba(4, 16, 30, 0.55));
    .gg-icon {
      font-size: 34px;
      color: #35c6ff;
    }
    .gg-title {
      font-size: 16px;
      letter-spacing: 2px;
      color: #cfe9ff;
    }
    .gg-desc {
      font-size: 12px;
      color: rgba(159, 212, 255, 0.55);
    }
  }
}
</style>

<style lang="scss">
/* OverlayView 元素由 API 动态创建，无法携带 scoped 属性，用组件根类名限定作用域 */
.google-map {
  .gm-ports {
    position: absolute;
    inset: 0;
    z-index: 3;
  }
  .gm-marker {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transform: translate(-50%, -50%);
    .gp-pulse {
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
        animation: gmp-ping 1.8s ease-out infinite;
      }
    }
    .gp-label {
      padding: 3px 10px;
      font-size: 12px;
      letter-spacing: 1px;
      white-space: nowrap;
      color: #d5f2ff;
      background: rgba(6, 42, 71, 0.82);
      border: 1px solid rgba(0, 136, 240, 0.55);
      border-radius: 4px;
      box-shadow: 0 2px 10px rgba(0, 20, 40, 0.5);
      backdrop-filter: blur(3px);
      transition: all 0.2s;
    }
    &:hover .gp-label {
      color: #fff;
      background: rgba(0, 90, 160, 0.95);
      border-color: #35c6ff;
      box-shadow: 0 0 14px rgba(53, 198, 255, 0.6);
    }
  }
}
@keyframes gmp-ping {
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
