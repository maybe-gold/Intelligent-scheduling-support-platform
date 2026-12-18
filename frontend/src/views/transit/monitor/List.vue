<template>
  <ScreenLayout title="在途监管" :show-select="false">
    <div ref="mapRef" class="tm-wrap">
      <!-- 预警电子围栏图例（数据来自智慧地图模块绘制，geo_fence 表） -->
      <div v-if="fenceCount" class="tm-fence-legend">
        <span class="fl-dot"></span>{{ t("olDemo.fenceLegend", { n: fenceCount }) }}
      </div>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
// 在途监管：卫星底图 + 昆磨运输走廊线路 + 摄像头点位
// 点击摄像头 → 点位旁弹出视频流（CameraSim 模拟流），支持全屏/退出全屏
// 电子围栏：读取智慧地图模块绘制的启用围栏（/geo/fence），以低透明度黄色区域渲染
import { createApp, h, defineComponent, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import CameraSim from "@/components/screen/CameraSim.vue";
import { MAP_PROVIDER, GOOGLE_MAP_KEY, TIANDITU_KEY } from "@/config/map";
import { loadTdtScript, loadGoogleScript, cameraIconUri } from "@/utils/mapLoader";
import http from "@/utils/http";

// G8511 昆磨运输走廊线路
const ROUTE: [number, number][] = [
  [102.83, 24.95], // 昆明
  [102.55, 24.35], // 玉溪
  [102.0, 23.6], // 元江
  [101.69, 23.43], // 墨江
  [100.97, 23.06], // 宁洱
  [100.8, 22.01], // 景洪
  [101.14, 21.19] // 磨憨口岸
];

// 沿线摄像头点位
const CAMERAS = [
  { id: 1, name: "昆明南收费站卡口", lng: 102.8, lat: 24.92, seed: 1 },
  { id: 2, name: "呈贡高速卡口", lng: 102.79, lat: 24.82, seed: 2 },
  { id: 3, name: "玉溪段监控", lng: 102.55, lat: 24.33, seed: 3 },
  { id: 4, name: "元江特大桥监控", lng: 102.02, lat: 23.58, seed: 4 },
  { id: 5, name: "墨江服务区卡口", lng: 101.69, lat: 23.42, seed: 5 },
  { id: 6, name: "宁洱隧道口监控", lng: 100.99, lat: 23.05, seed: 6 },
  { id: 7, name: "景洪城区卡口", lng: 100.8, lat: 22.02, seed: 7 },
  { id: 8, name: "磨憨口岸联检卡口", lng: 101.14, lat: 21.22, seed: 8 }
];

const { t } = useI18n();
const mapRef = ref<HTMLDivElement>();
const activeCam = ref<any>(null);
const isFullscreen = ref(false);
const fenceCount = ref(0);

let map: any = null;
let routeLine: any = null;
let camMarkers: any[] = [];
let fenceOverlays: any[] = [];
let popupApp: any = null;
let activeInfo: any = null;
let popupHost: HTMLElement | null = null;
let suppressMapClickUntil = 0;

// ============ 电子围栏（智慧地图绘制数据的渲染） ============

/** 拉取启用的围栏（失败静默：围栏缺失不影响监管主体功能） */
async function loadEnabledFences(): Promise<any[]> {
  try {
    const list = (await http.get("/geo/fence")) as any[];
    return (list || []).filter(
      (f) => f.enabled && Array.isArray(f.points) && f.points.length >= 3
    );
  } catch {
    return [];
  }
}

/** 低透明度黄色 = 预警围栏的统一视觉标识 */
function addFenceTianditu(fence: any) {
  const T = (window as any).T;
  if (!map) return; // 围栏请求返回时组件可能已卸载（onBeforeUnmount 已置空 map）
  const polygon = new T.Polygon(
    fence.points.map(([lng, lat]: [number, number]) => new T.LngLat(lng, lat)),
    {
      color: "#f5c518",
      weight: 1.5,
      opacity: 0.9,
      fillColor: "#f5c518",
      fillOpacity: 0.16
    }
  );
  map.addOverLay(polygon);
  fenceOverlays.push(polygon);
}

function addFenceGoogle(fence: any) {
  const google = (window as any).google;
  if (!map) return; // 围栏请求返回时组件可能已卸载
  const polygon = new google.maps.Polygon({
    paths: fence.points.map(([lng, lat]: [number, number]) => ({ lng, lat })),
    strokeColor: "#f5c518",
    strokeOpacity: 0.9,
    strokeWeight: 1.5,
    fillColor: "#f5c518",
    fillOpacity: 0.16,
    clickable: false
  });
  polygon.setMap(map);
  fenceOverlays.push(polygon);
}

/** 弹窗播放器（render 函数组件：CameraSim + 全屏切换，Teleport 支持真全屏） */
const CameraPopupPlayer = defineComponent({
  props: { name: String, fullscreen: Boolean },
  emits: ["close", "toggle-fs"],
  setup(p: any, { emit }) {
    return () =>
      h("div", { class: p.fullscreen ? "cam-player fs" : "cam-player" }, [
        h("div", { class: "cp-head" }, [
          h("span", { class: "cp-title" }, `${p.name} · 实时监控流`),
          h("div", { class: "cp-actions" }, [
            h("button", { class: "cp-btn", onClick: () => emit("toggle-fs") },
              p.fullscreen ? "✕ 退出全屏" : "⛶ 全屏播放"),
            h("button", { class: "cp-btn", onClick: () => emit("close") }, "✕ 关闭")
          ])
        ]),
        h("div", { class: "cp-body" }, [h(CameraSim, { name: p.name, seed: 1 })]),
        h("div", { class: "cp-foot" }, "G8511 昆磨运输走廊 · 在途监管演示流 · 1080P")
      ]);
  }
});

function openPopup(cam: any, mountInto: (container: HTMLElement) => void) {
  closePopup();
  activeCam.value = cam;
  const container = document.createElement("div");
  container.className = "cam-popup-host";
  popupHost = container;
  mountInto(container);
  // 记录原始父容器（全屏移到 body 后，退出全屏放回）
  (container as any).__origParent = container.parentElement;  popupApp = createApp({
    render: () =>
      h(CameraPopupPlayer, {
        name: cam.name,
        fullscreen: isFullscreen.value,
        onClose: closePopup,
        onToggleFs: toggleFullscreen
      })
  });
  popupApp.mount(container);
}

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  // 全屏时把弹窗挂到 body（避免被地图窗格裁剪）；退出时放回原锚点容器
  if (popupHost) {
    if (isFullscreen.value) document.body.appendChild(popupHost);
    else (popupHost as any).__origParent?.appendChild(popupHost);
  }
}

function closePopup() {
  if (popupApp) {
    popupApp.unmount();
    popupApp = null;
  }
  isFullscreen.value = false;
  activeCam.value = null;
  popupHost = null;
  if (activeInfo) {
    try {
      activeInfo.close?.();
    } catch {
      /* ignore */
    }
    try {
      map?.closeInfoWindow?.();
    } catch {
      /* ignore */
    }
    activeInfo = null;
  }
}

// ============ 引擎初始化 ============

async function initTianditu() {
  await loadTdtScript(TIANDITU_KEY);
  const T = (window as any).T;
  map = new T.Map(mapRef.value);
  map.centerAndZoom(new T.LngLat(101.6, 23.2), 7);
  map.setMapType(w().TMAP_HYBRID_MAP ?? w().TMAP_SATELLITE_MAP);
  try {
    map.removeControl();
  } catch {
    /* ignore */
  }

  // 运输走廊线路
  routeLine = new T.Polyline(
    ROUTE.map(([lng, lat]) => new T.LngLat(lng, lat)),
    { color: "#ffd04b", weight: 3, opacity: 0.85 }
  );
  map.addOverLay(routeLine);

  // 摄像头标点
  const icon = new T.Icon({
    iconUrl: cameraIconUri(),
    iconSize: new T.Point(36, 36),
    iconAnchor: new T.Point(18, 18)
  });
  for (const cam of CAMERAS) {
    const marker = new T.Marker(new T.LngLat(cam.lng, cam.lat), { icon });
    marker.addEventListener("click", () => {
      // 天地图会把 marker 点击冒泡给地图，短窗口内抑制地图空白点击的关闭逻辑
      suppressMapClickUntil = Date.now() + 1200;
      // 点位偏上时弹窗会出屏：把视野中心移到点位以北，点位落到屏幕下半，上方留出弹窗空间
      try {
        map.panTo(new T.LngLat(cam.lng, cam.lat + 2.4));
      } catch {
        /* ignore */
      }
      setTimeout(() => {
        suppressMapClickUntil = Date.now() + 800;
        const lnglat = new T.LngLat(cam.lng, cam.lat);
        openPopup(cam, (container) => {
          const win = new T.InfoWindow(container, {
            offset: new T.Point(0, -24)
          });
          activeInfo = win;
          try {
            marker.openInfoWindow(win);
          } catch {
            map.openInfoWindow(win, lnglat);
          }
        });
      }, 380);
    });
    map.addOverLay(marker);
    camMarkers.push(marker);
  }

  // 空白处点击关闭弹窗（marker 冒泡已抑制）
  map.addEventListener("click", () => {
    if (Date.now() < suppressMapClickUntil) return;
    closePopup();
  });

  // 电子围栏（预警区域，黄色半透明）
  const fences = await loadEnabledFences();
  fences.forEach((f) => addFenceTianditu(f));
  fenceCount.value = fences.length;
}

async function initGoogle() {
  await loadGoogleScript(GOOGLE_MAP_KEY);
  const google = (window as any).google;
  map = new google.maps.Map(mapRef.value, {
    center: { lat: 23.2, lng: 101.6 },
    zoom: 7,
    mapTypeId: "hybrid",
    disableDefaultUI: true,
    zoomControl: true,
    clickableIcons: false
  });

  routeLine = new google.maps.Polyline({
    path: ROUTE.map(([lng, lat]) => ({ lat, lng })),
    strokeColor: "#ffd04b",
    strokeOpacity: 0.85,
    strokeWeight: 3,
    clickable: false
  });
  routeLine.setMap(map);

  const icon = {
    url: cameraIconUri(),
    scaledSize: new google.maps.Size(36, 36),
    anchor: new google.maps.Point(18, 18)
  };
  for (const cam of CAMERAS) {
    const marker = new google.maps.Marker({
      position: { lat: cam.lat, lng: cam.lng },
      map,
      icon,
      title: cam.name
    });
    marker.addListener("click", () => {
      openPopup(cam, (container) => {
        activeInfo = new google.maps.InfoWindow({
          content: container,
          pixelOffset: new google.maps.Size(0, -14)
        });
        activeInfo.open({ map, position: { lat: cam.lat, lng: cam.lng } });
      });
    });
    camMarkers.push(marker);
  }

  map.addListener("click", () => closePopup());

  // 电子围栏（预警区域，黄色半透明）
  const fences = await loadEnabledFences();
  fences.forEach((f) => addFenceGoogle(f));
  fenceCount.value = fences.length;
}

function w() {
  return window as any;
}

// ============ 生命周期 ============

onMounted(async () => {
  try {
    if (MAP_PROVIDER === "tianditu") {
      if (!TIANDITU_KEY) throw new Error("请在 frontend/.env 配置 VITE_TIANDITU_KEY");
      await initTianditu();
    } else {
      if (!GOOGLE_MAP_KEY) throw new Error("请在 frontend/.env 配置 VITE_GOOGLE_MAP_KEY");
      await initGoogle();
    }
  } catch (e: any) {
    if (mapRef.value) {
      mapRef.value.innerHTML =
        `<div class="tm-fallback">${e?.message || "网络原因暂时无法加载地图引擎资源，请检查网络连接后重试"}</div>`;
    }
  }
});

onBeforeUnmount(() => {
  closePopup();
  for (const m of camMarkers) {
    try {
      m.setMap?.(null);
    } catch {
      /* ignore */
    }
  }
  camMarkers = [];
  // Google 覆盖物用 setMap(null)；天地图覆盖物没有 setMap（可选调用是静默空操作，不能靠 catch 兜底），
  // 需按是否存在 setMap 方法分流
  for (const f of fenceOverlays) {
    try {
      if (typeof f.setMap === "function") {
        f.setMap(null);
      } else {
        map?.removeOverLay?.(f);
      }
    } catch {
      /* ignore */
    }
  }
  fenceOverlays = [];
  try {
    routeLine?.setMap?.(null);
  } catch {
    /* ignore */
  }
  routeLine = null;
  map = null;
});
</script>

<style scoped lang="scss">
.tm-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  background: #061424;
  .tm-fence-legend {
    position: absolute;
    right: 14px;
    top: 14px;
    z-index: 500;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    font-size: 12px;
    letter-spacing: 1px;
    color: #f5e08a;
    background: rgba(6, 20, 36, 0.72);
    border: 1px solid rgba(245, 197, 24, 0.45);
    border-radius: 14px;
    backdrop-filter: blur(2px);
    pointer-events: none;
    user-select: none;
    .fl-dot {
      width: 10px;
      height: 10px;
      border-radius: 2px;
      background: rgba(245, 197, 24, 0.28);
      border: 1px solid #f5c518;
    }
  }
  /* 天地图 InfoWindow 白色气泡样式覆盖（内容为深色播放器） */
  :deep(.tdt-infowindow-content-wrapper) {
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }
  :deep(.tdt-infowindow-content) {
    width: 480px !important;
    background: transparent !important;
  }
  :deep(.tdt-infowindow) {
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
  }
  .tm-fallback {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(207, 233, 255, 0.7);
    font-size: 13px;
    letter-spacing: 1px;
  }
}
</style>

<!-- 弹窗播放器：Teleport/引擎 InfoWindow 内动态挂载，样式全局 -->
<style lang="scss">
.cam-popup-host .cam-player,
.cam-player {
  width: 460px;
  background: rgba(4, 22, 40, 0.96);
  border: 1px solid rgba(0, 136, 240, 0.55);
  border-radius: 8px;
  box-shadow: 0 10px 34px rgba(0, 10, 25, 0.65);
  overflow: hidden;
  font-family: inherit;
  &.fs {
    position: fixed;
    inset: 0;
    z-index: 99999;
    width: 100vw;
    height: 100vh;
    border-radius: 0;
    border: none;
    display: flex;
    flex-direction: column;
  }
  .cp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    background: linear-gradient(90deg, rgba(0, 90, 160, 0.5), transparent);
    .cp-title {
      font-size: 13px;
      font-weight: 600;
      color: #d5f2ff;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .cp-actions {
      display: flex;
      gap: 8px;
    }
    .cp-btn {
      padding: 3px 10px;
      font-size: 11px;
      color: #9fd4ff;
      background: rgba(0, 136, 240, 0.2);
      border: 1px solid rgba(0, 136, 240, 0.5);
      border-radius: 3px;
      cursor: pointer;
      transition: all 0.15s;
      &:hover {
        color: #fff;
        border-color: #35c6ff;
        background: rgba(0, 136, 240, 0.45);
      }
    }
  }
  .cp-body {
    height: 260px;
    .fs & {
      flex: 1;
      height: auto;
    }
  }
  .cp-foot {
    padding: 6px 12px;
    font-size: 11px;
    color: rgba(159, 212, 255, 0.45);
    font-family: Consolas, monospace;
    border-top: 1px dashed rgba(0, 136, 240, 0.3);
  }
}
.cam-player.fs .cp-title,
.cam-player.fs .cp-btn {
  font-size: 14px;
}
</style>
