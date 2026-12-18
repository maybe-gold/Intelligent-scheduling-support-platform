<template>
  <div class="tdt-map" :class="{ picking, 'tdt-fs-on': fsMode }">
    <!-- 地图容器 -->
    <div ref="mapRef" class="tm-container"></div>

    <!-- 大屏色调叠加层（卫星影像融入深蓝风格） -->
    <div class="tm-tint"></div>

    <!-- 模块全屏切换（原坐标拾取按钮已移除） -->
    <button class="map-fs-btn" :class="{ on: fsMode }" @click="toggleFullscreen">
      {{ fsMode ? "⤡ 退出全屏" : "⛶ 全屏" }}
    </button>

    <!-- 未配置密钥时的引导卡 -->
    <div v-if="!ready" class="tm-guide">
      <div class="tg-icon"><global-outlined /></div>
      <div class="tg-title">{{ loadError || "接入天地图卫星影像" }}</div>
      <div class="tg-desc">
        <template v-if="loadError">
          当前网络无法访问天地图服务资源，请检查网络连接后重试；地图模块暂不可用，其余功能不受影响
        </template>
        <template v-else>
          请在 frontend/.env 配置 VITE_TIANDITU_KEY 后重启 dev
        </template>
      </div>
      <button v-if="loadError" class="tg-retry" :disabled="retrying" @click="retryLoad">
        {{ retrying ? "重试中…" : "重试连接" }}
      </button>
    </div>

    <!-- 车辆轨迹面板（点击车辆 🚂 弹出）：最近 15 个点位 + 状态 + 轨迹回放 -->
    <div v-if="trackVehicle" class="track-panel">
      <div class="tp-head">
        <span class="tp-title">{{ trackVehicle.id }} · {{ trackVehicle.name }}</span>
        <button class="tp-close" @click="closeTrackPanel">✕</button>
      </div>
      <div class="tp-table">
        <table>
          <thead>
            <tr>
              <th>时间</th><th>经度</th><th>纬度</th><th>速度</th><th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(r, i) in trackRows"
              :key="i"
              :class="{ warn: r.status !== '正常' && r.status !== '缓行' }"
            >
              <td>{{ r.time }}</td>
              <td>{{ r.lng.toFixed(5) }}</td>
              <td>{{ r.lat.toFixed(5) }}</td>
              <td>{{ r.speed }} km/h</td>
              <td>{{ r.status }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="tp-foot">
        <button
          class="tp-replay"
          :class="{ playing: trackReplaying }"
          @click="toggleReplay"
        >
          {{ trackReplaying ? "⏹ 停止回放" : "▶ 轨迹回放" }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 天地图卫星大屏（国内演示）：官方 JS API 4.0 动态加载（零 npm 依赖）
// - 卫星混合图层（影像 + 地名注记），中心昆明市
// - 8 口岸 SMIL 脉冲标注 + 主口岸连线，点击进入国门大屏
// - 密钥只从配置读取：frontend/.env 的 VITE_TIANDITU_KEY
import { GlobalOutlined } from "@ant-design/icons-vue";
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { TIANDITU_KEY, MAP_CENTER, MAP_ZOOM } from "@/config/map";
import { loadTdtScript } from "@/utils/mapLoader";
import { useCoordPicker } from "@/hooks/useCoordPicker";
import portsData from "@/assets/geo/ports.json";

const emit = defineEmits<{ (e: "select", code: string): void }>();
const router = useRouter();
const { picking, pick } = useCoordPicker();
const MAIN_PORT = "XSMG";

/**
 * 演示车辆点位（静态示例数据）：以"相对地图中心的像素偏移"定义位置，
 * 渲染时按当前缩放层级换算成经纬度——无论初始 zoom 是 6（全省）还是 14（街景），
 * 点位都以固定像素距离散布在中心周围，保证初始视野内可见。接入实时车辆接口后替换此数组。
 */
const demoVehicles: { id: string; name: string; dx: number; dy: number; state: "normal" | "warning" }[] = [
  { id: "V-01", name: "在途货车 · 通道A", dx: -220, dy: -120, state: "normal" },
  { id: "V-02", name: "冷链车 · 温控异常", dx: 180, dy: -90, state: "warning" },
  { id: "V-03", name: "集装箱车 · 通道B", dx: 120, dy: 130, state: "normal" },
  { id: "V-04", name: "保税车 · 超时滞留", dx: -140, dy: 140, state: "warning" },
  { id: "V-05", name: "跨境货车 · 通道C", dx: 260, dy: 30, state: "normal" }
];

const mapRef = ref<HTMLDivElement>();
const ready = ref(false);
const loadError = ref("");
const retrying = ref(false);

/** 加载天地图脚本并初始化；失败给出可读提示（含重试入口） */
function loadMapScript() {
  loadError.value = "";
  loadTdtScript(TIANDITU_KEY)
    .then(() => {
      initMap();
      retrying.value = false;
    })
    .catch(() => {
      retrying.value = false;
      loadError.value = "天地图服务暂时无法访问";
    });
}

/** 引导卡「重试连接」 */
function retryLoad() {
  retrying.value = true;
  loadMapScript();
}

// —— 模块全屏：卫星图铺满视口（Esc 或按钮退出）——
const fsMode = ref(false);
function toggleFullscreen() {
  fsMode.value = !fsMode.value;
}
function onFsKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && fsMode.value) fsMode.value = false;
}

// —— 车辆轨迹面板：点击车辆 🚂 弹出右侧面板，展示最近 15 个坐标点 + 状态，
//    支持轨迹回放。demo 轨迹由当前坐标回推生成，接入真实接口后替换为轨迹拉取 ——
const trackVehicle = ref<any>(null);
const trackRows = ref<any[]>([]);
const trackReplaying = ref(false);
let trackLines: any[] = []; // 双层轨迹线：深色描边 + 亮色芯线
let trackChevrons: any[] = []; // 沿轨迹的方向箭头（脉冲流动）
let replayMarker: any = null;
let replayState: "normal" | "warning" = "normal";
let replayRaf = 0;
let replayStart = 0;

const fmtTime = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function openTrackPanel(v: any, lng: number, lat: number) {
  trackVehicle.value = v;
  stopReplay(true);
  // 种子伪随机（同一车辆每次点开的轨迹一致），从当前坐标回推 14 步：每步 5 分钟、小位移
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const base = v.id.split("").reduce((s: number, c: string) => s + c.charCodeAt(0), 0);
  const states = v.state === "warning" ? ["超速", "偏航", "滞留"] : ["正常", "正常", "缓行"];
  const now = Date.now();
  const rows: any[] = [];
  // 模拟真实行车路线：沿单一行进方向匀速推进 + 轻微侧向漂移（无折返、无锯齿）
  const heading = rand(base) * Math.PI * 2; // 本条轨迹的总体行进方位（弧度）
  const fx = Math.sin(heading);
  const fy = Math.cos(heading);
  const lx = Math.cos(heading);
  const ly = -Math.sin(heading);
  let plng = lng;
  let plat = lat;
  for (let i = 14; i >= 1; i--) {
    const back = 0.02 * (0.85 + rand(base + i) * 0.3); // 沿行进方向回退一步
    const side = (rand(base + i * 3.1) - 0.5) * 0.014; // 侧向漂移
    plng -= fx * back + lx * side;
    plat -= fy * back + ly * side;
    rows.unshift({
      time: fmtTime(now - i * 5 * 60 * 1000),
      lng: plng,
      lat: plat,
      speed:
        v.state === "warning"
          ? 60 + Math.round(rand(base + i) * 60)
          : 35 + Math.round(rand(base + i) * 25),
      status: states[Math.floor(rand(base + i * 7) * states.length)],
    });
  }
  rows.push({
    time: fmtTime(now),
    lng,
    lat,
    speed: v.state === "warning" ? 78 : 42,
    status: v.state === "warning" ? "预警" : "正常",
  });
  trackRows.value = rows;
  drawTrackLine();
  // 打开面板即适配全程视野：居中轨迹包围盒，层级保证整条轨迹可见
  fitTrackView();
}

/** 方向箭头图标（data URI SVG）：随路段方位角旋转；begin 按路线进度错开 →
 *  单道脉冲波沿轨迹从起点传播到终点（一周 1.6 秒），不是全员乱闪 */
function chevronIconUri(deg: number, phaseFrac: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<path d="M12 3 L19 14 L12 10.5 L5 14 Z" fill="#ffb03a" transform="rotate(${deg} 12 12)">` +
    `<animate attributeName="opacity" values="0.3;1;0.3" dur="1.6s" begin="${(phaseFrac * 1.6).toFixed(2)}s" repeatCount="indefinite"/>` +
    `</path></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function drawTrackLine() {
  if (!map) return;
  const T = (window as any).T;
  trackLines.forEach((l) => map!.removeOverLay(l));
  trackChevrons.forEach((c) => map!.removeOverLay(c));
  trackLines = [];
  trackChevrons = [];
  const pts = trackRows.value.map((r) => new T.LngLat(r.lng, r.lat));
  // 双层轨迹线：深色描边垫底 + 亮色芯线，卫星影像上也足够显眼
  trackLines.push(
    new T.Polyline(pts, { color: "rgba(58, 43, 8, 0.9)", weight: 7, opacity: 0.9 }),
    new T.Polyline(pts, { color: "#ffb03a", weight: 4, opacity: 1 }),
  );
  trackLines.forEach((l) => map!.addOverLay(l));
  // 每个路段中点放一枚方向箭头，方位角 = atan2(Δlng, Δlat)（0° 指北，顺时针）
  const segCount = rows2Segments();
  for (let i = 0; i < segCount; i++) {
    const a = trackRows.value[i];
    const b = trackRows.value[i + 1];
    const deg = (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
    const icon = new T.Icon({
      iconUrl: chevronIconUri(deg, i / segCount),
      iconSize: new T.Point(24, 24),
      iconAnchor: new T.Point(12, 12)
    });
    const chevron = new T.Marker(
      new T.LngLat((a.lng + b.lng) / 2, (a.lat + b.lat) / 2),
      { icon }
    );
    map.addOverLay(chevron);
    trackChevrons.push(chevron);
  }
}

// 轨迹段数 = 点数 - 1
const rows2Segments = () => Math.max(trackRows.value.length - 1, 0);

/** 轨迹视野适配：中心 = 轨迹包围盒中心；缩放层级由起止点跨度与视口尺寸反推，
 *  取宽/高两轴更紧的一档（留 15% 边距），确保整条轨迹都在屏内 */
function fitTrackView() {
  if (!map || !trackRows.value.length) return;
  const T = (window as any).T;
  const l = Math.min(...trackRows.value.map((r) => r.lng));
  const r = Math.max(...trackRows.value.map((r) => r.lng));
  const b = Math.min(...trackRows.value.map((r) => r.lat));
  const t = Math.max(...trackRows.value.map((r) => r.lat));
  const cLng = (l + r) / 2;
  const cLat = (b + t) / 2;
  const wrap = mapRef.value;
  const w = wrap?.clientWidth || 800;
  const h = wrap?.clientHeight || 600;
  const lngSpan = Math.max(r - l, 0.004); // 防零跨度
  const latSpan = Math.max(t - b, 0.003);
  const cosLat = Math.max(Math.cos((cLat * Math.PI) / 180), 0.3);
  // 墨卡托：deg lng/px = 360/2^(z+8)，deg lat/px = 360·cos(lat)/2^(z+8)
  const zLng = Math.log2((360 * w * 0.85) / lngSpan) - 8;
  const zLat = Math.log2((360 * h * 0.85 * cosLat) / latSpan) - 8;
  const zoom = Math.max(4, Math.min(Math.floor(Math.min(zLng, zLat)), 17));
  map.centerAndZoom(new T.LngLat(cLng, cLat), zoom);
}

function toggleReplay() {
  if (!map || !trackRows.value.length) return;
  const T = (window as any).T;
  if (trackReplaying.value) {
    stopReplay(false);
    return;
  }
  trackReplaying.value = true;
  fitTrackView(); // 视角居中轨迹 + 按起止点跨度定层级，整条轨迹可见
  replayState = trackVehicle.value?.state ?? "normal";
  replayMarker = new T.Marker(
    new T.LngLat(trackRows.value[0].lng, trackRows.value[0].lat),
    {
      icon: new T.Icon({
        iconUrl: vehicleIconUri(replayState),
        iconSize: new T.Point(36, 36),
        iconAnchor: new T.Point(18, 18)
      })
    }
  );
  map.addOverLay(replayMarker);
  replayStart = performance.now();
  replayRaf = requestAnimationFrame(replayLoop);
}

function replayLoop(now: number) {
  if (!trackReplaying.value || !replayMarker || !map) return;
  const seg = 1400; // 每段 1.4 秒——车辆图标沿轨迹缓慢行进
  const rows = trackRows.value;
  const t = (now - replayStart) / seg;
  // 只播放一遍：走完移除回放图标（轨迹与箭头保留），按钮恢复可再次回放
  if (t >= rows.length - 1) {
    stopReplay(false);
    return;
  }
  const i = Math.floor(t);
  const f = t - i;
  const a = rows[i];
  const b = rows[i + 1];
  const T = (window as any).T;
  replayMarker.setLngLat(
    new T.LngLat(a.lng + (b.lng - a.lng) * f, a.lat + (b.lat - a.lat) * f)
  );
  replayRaf = requestAnimationFrame(replayLoop);
}

function stopReplay(clearAll: boolean) {
  trackReplaying.value = false;
  cancelAnimationFrame(replayRaf);
  if (replayMarker && map) map.removeOverLay(replayMarker);
  replayMarker = null;
  if (clearAll) {
    trackLines.forEach((l) => map && map.removeOverLay(l));
    trackLines = [];
    trackChevrons.forEach((c) => map && map.removeOverLay(c));
    trackChevrons = [];
  }
}

function closeTrackPanel() {
  stopReplay(true);
  trackVehicle.value = null;
  trackRows.value = [];
}

let map: any = null;
let resizeOb: ResizeObserver | null = null;
const overlays: any[] = [];

/**
 * 标签相对点位的像素偏移（T.Label 定位 = 点位 + offset，锚点是标签左上角）。
 * x = 图标半径 + 4px 间距（标签从图标右缘外侧起排）；y = -9 ≈ 负半个 13px 行高，
 * 让标签与图标垂直居中。观感不对时只调这两个数。
 */
const LABEL_OFFSET_PORT = { x: 24, y: -3 };    // 口岸图标 40px（半径 20）
const LABEL_OFFSET_VEHICLE = { x: 22, y: -3 }; // 车辆图标 36px（半径 18）

/** 脉冲标注 SVG（SMIL 动画，data URI 形式作为 Icon） */
function pulseIconUri(color: string, glow: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">` +
    `<circle cx="20" cy="20" r="5" fill="${color}" stroke="#d5f2ff" stroke-width="1.5"/>` +
    `<circle cx="20" cy="20" r="5" fill="none" stroke="${glow}" stroke-width="1.5">` +
    `<animate attributeName="r" from="5" to="16" dur="1.7s" repeatCount="indefinite"/>` +
    `<animate attributeName="opacity" from="0.9" to="0" dur="1.7s" repeatCount="indefinite"/>` +
    `</circle></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** 标签文字统一样式：1px 硬描边（无模糊，保证锐利）+ 轻微下投影（层次感不糊字形） */
function labelText(text: string, color: string): string {
  return (
    `<span style="color:${color};font-size:13px;font-weight:600;` +
    `text-shadow:-1px 0 #04121c,1px 0 #04121c,0 -1px #04121c,0 1px #04121c,0 2px 4px rgba(2,10,16,0.9);">` +
    `${text}</span>`
  );
}

/** 车辆图标：🚂 表情 + 状态描边；预警态追加 SMIL 脉冲光环（data URI SVG 作 Icon） */
function vehicleIconUri(state: "normal" | "warning"): string {
  const ring = state === "warning" ? "#ff6b6b" : "#35c6ff";
  const pulse =
    state === "warning"
      ? `<circle cx="18" cy="18" r="12" fill="none" stroke="${ring}" stroke-width="2">` +
        `<animate attributeName="r" from="12" to="24" dur="1.6s" repeatCount="indefinite"/>` +
        `<animate attributeName="opacity" from="0.8" to="0" dur="1.6s" repeatCount="indefinite"/>` +
        `</circle>`
      : "";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">` +
    pulse +
    `<circle cx="18" cy="18" r="14" fill="rgba(6,42,71,0.92)" stroke="${ring}" stroke-width="1.5"/>` +
    `<text x="18" y="24" font-size="16" text-anchor="middle">🚂</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function initMap() {
  const T = (window as any).T;
  if (!T || !mapRef.value) return;

  map = new T.Map(mapRef.value);
  map.centerAndZoom(new T.LngLat(MAP_CENTER.lng, MAP_CENTER.lat), MAP_ZOOM);

  // 卫星混合（影像 + 地名注记）；不可用时回退纯卫星
  const w = window as any;
  map.setMapType(w.TMAP_HYBRID_MAP ?? w.TMAP_SATELLITE_MAP);

  try {
    map.removeControl();
  } catch {
    /* 无控件时忽略 */
  }

  const main = (portsData as any[]).find((p) => p.code === MAIN_PORT)!;

  // 主口岸 → 各口岸装饰连线（浅色）
  for (const p of portsData as any[]) {
    if (p.code === MAIN_PORT) continue;
    const poly = new T.Polyline(
      [new T.LngLat(main.lon, main.lat), new T.LngLat(p.lon, p.lat)],
      { color: "rgba(53,198,255,0.38)", weight: 1, opacity: 0.7 }
    );
    map.addOverLay(poly);
    overlays.push(poly);
  }

  // 口岸脉冲标注 + 名称
  for (const p of portsData as any[]) {
    const isMain = p.code === MAIN_PORT;
    const icon = new T.Icon({
      iconUrl: pulseIconUri(isMain ? "#ffd04b" : "#35c6ff", isMain ? "#ffd04b" : "#35c6ff"),
      iconSize: new T.Point(40, 40),
      iconAnchor: new T.Point(20, 20)
    });
    const marker = new T.Marker(new T.LngLat(p.lon, p.lat), { icon });
    marker.addEventListener("click", () => {
      if (picking.value) return; // 拾取模式下不触发点位跳转
      emit("select", p.code);
      router.push({ path: "/voucher/gateway", query: { port: p.code } });
    });
    map.addOverLay(marker);
    overlays.push(marker);

    const label = new T.Label({
      text: labelText(p.name, "#cfe9ff"),
      position: marker.getLngLat(),
      offset: new T.Point(LABEL_OFFSET_PORT.x, LABEL_OFFSET_PORT.y)
    });
    map.addOverLay(label);
    overlays.push(label);
  }

  // 演示车辆点位（🚂）：像素偏移 → 经纬度换算（Web 墨卡托：1px = 360 / 2^(zoom+8) 度，
  // 纬度按 1/cos(纬度)≈1.1 粗修正，演示精度足够）；预警态红色脉冲，正常态青色静态
  const lngPerPx = 360 / Math.pow(2, MAP_ZOOM + 8);
  const latPerPx = lngPerPx * 1.1;
  for (const v of demoVehicles) {
    const warn = v.state === "warning";
    const vlng = MAP_CENTER.lng + v.dx * lngPerPx;
    const vlat = MAP_CENTER.lat - v.dy * latPerPx;
    const lngLat = new T.LngLat(vlng, vlat);
    const icon = new T.Icon({
      iconUrl: vehicleIconUri(v.state),
      iconSize: new T.Point(36, 36),
      iconAnchor: new T.Point(18, 18)
    });
    const marker = new T.Marker(lngLat, { icon });
    marker.addEventListener("click", () => {
      if (picking.value) return;
      openTrackPanel(v, vlng, vlat);
    });
    map.addOverLay(marker);
    overlays.push(marker);

    const label = new T.Label({
      text: labelText(`${warn ? "⚠ " : ""}${v.id} ${v.name}`, warn ? "#ff9b9b" : "#9be8c0"),
      position: marker.getLngLat(),
      offset: new T.Point(LABEL_OFFSET_VEHICLE.x, LABEL_OFFSET_VEHICLE.y)
    });
    map.addOverLay(label);
    overlays.push(label);
  }

  // 容器尺寸变化时重算瓦片
  resizeOb = new ResizeObserver(() => {
    try {
      map?.checkResize?.();
    } catch {
      /* ignore */
    }
  });
  resizeOb.observe(mapRef.value);

  // 坐标拾取：地图点击读取经纬度（天地图事件回调带 e.lnglat）
  map.addEventListener("click", (e: any) => {
    if (picking.value && e.lnglat) pick(e.lnglat.lng, e.lnglat.lat);
  });

  // 首挂时容器可能尚未完成布局，centerAndZoom 会算错视野；
  // 布局就绪后先补一次瓦片重算再重设视野（天地图 resize 会漂移中心，需显式复位）
  setTimeout(() => {
    try {
      map?.checkResize?.();
      map?.centerAndZoom(new T.LngLat(MAP_CENTER.lng, MAP_CENTER.lat), MAP_ZOOM);
    } catch {
      /* ignore */
    }
  }, 800);

  ready.value = true;
}

function destroyMap() {
  cancelAnimationFrame(replayRaf);
  trackReplaying.value = false;
  trackVehicle.value = null;
  trackRows.value = [];
  trackLines = [];
  trackChevrons = [];
  replayMarker = null;
  resizeOb?.disconnect();
  resizeOb = null;
  if (map) {
    for (const o of overlays) {
      try {
        map.removeOverLay(o);
      } catch {
        /* ignore */
      }
    }
    overlays.length = 0;
    try {
      map.dispose?.();
    } catch {
      /* ignore */
    }
    map = null;
  }
}

onMounted(() => {
  window.addEventListener("keydown", onFsKeydown);
  if (!TIANDITU_KEY) return; // 引导卡提示配置 .env
  loadMapScript();
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onFsKeydown);
  destroyMap();
});
</script>

<style scoped lang="scss">
.tdt-map {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  // 全屏模式：固定铺满视口，页面其他元素全部被覆盖
  &.tdt-fs-on {
    position: fixed;
    inset: 0;
    z-index: 2000;
    border-radius: 0;
    background: #061424;
  }
  .map-fs-btn {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 950;
    font-size: 12px;
    padding: 4px 10px;
    cursor: pointer;
    font-family: inherit;
    color: #cfe9ff;
    background: rgba(6, 42, 71, 0.85);
    border: 1px solid rgba(53, 198, 255, 0.45);
    border-radius: 6px;
    transition: background 0.15s;
    &:hover {
      background: rgba(53, 198, 255, 0.18);
    }
    &.on {
      color: #ffd04b;
      border-color: rgba(255, 208, 75, 0.55);
    }
  }
  .track-panel {
    position: absolute;
    top: 44px;
    right: 12px;
    bottom: 12px;
    width: 320px;
    z-index: 960;
    display: flex;
    flex-direction: column;
    background: rgba(4, 18, 28, 0.92);
    border: 1px solid rgba(53, 198, 255, 0.45);
    border-radius: 8px;
    overflow: hidden;
    .tp-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px;
      background: rgba(53, 198, 255, 0.12);
      .tp-title {
        color: #cfe9ff;
        font-size: 12px;
        font-weight: 600;
      }
      .tp-close {
        width: 22px;
        height: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        line-height: 1;
        font-size: 13px;
        cursor: pointer;
        color: rgba(207, 233, 255, 0.75);
        background: transparent;
        border: none;
        border-radius: 5px;
        transition:
          background 0.15s,
          color 0.15s;
        &:hover {
          color: #ff9b9b;
          background: rgba(255, 155, 155, 0.14);
        }
      }
    }
    .tp-table {
      flex: 1;
      overflow: auto;
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
        color: #cfe9ff;
      }
      th,
      td {
        padding: 4px 6px;
        text-align: left;
        white-space: nowrap;
        border-bottom: 1px solid rgba(53, 198, 255, 0.15);
      }
      th {
        position: sticky;
        top: 0;
        background: rgba(9, 31, 41, 0.96);
        color: #7fd6ff;
        font-weight: 600;
      }
      tr.warn td {
        color: #ff9b9b;
      }
    }
    .tp-foot {
      padding: 8px 10px;
      .tp-replay {
        width: 100%;
        font-size: 12px;
        padding: 6px 0;
        cursor: pointer;
        font-family: inherit;
        color: #04121c;
        background: #ffd04b;
        border: none;
        border-radius: 5px;
        &.playing {
          color: #ff9b9b;
          background: rgba(255, 95, 95, 0.15);
          border: 1px solid rgba(255, 95, 95, 0.5);
        }
      }
    }
  }
  .tm-container {
    width: 100%;
    height: 100%;
    background: #061424;
  }
  .tm-tint {
    position: absolute;
    inset: 0;
    z-index: 900;
    pointer-events: none;
    background:
      radial-gradient(120% 90% at 50% 40%, rgba(6, 32, 56, 0.05), rgba(4, 16, 30, 0.42)),
      linear-gradient(180deg, rgba(6, 32, 56, 0.25), transparent 30%, transparent 70%, rgba(6, 32, 56, 0.35));
  }
  &.picking .tm-container {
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
  .tm-guide {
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
    .tg-icon {
      font-size: 34px;
      color: #35c6ff;
    }
    .tg-title {
      font-size: 16px;
      letter-spacing: 2px;
      color: #cfe9ff;
    }
    .tg-desc {
      font-size: 12px;
      color: rgba(159, 212, 255, 0.55);
      max-width: 420px;
      text-align: center;
      line-height: 1.7;
    }
    // 加载失败时的重试按钮（引导卡默认 pointer-events:none，按钮单独放开）
    .tg-retry {
      pointer-events: auto;
      margin-top: 4px;
      font-size: 12px;
      padding: 5px 18px;
      cursor: pointer;
      font-family: inherit;
      color: #7fd6ff;
      background: rgba(4, 18, 32, 0.6);
      border: 1px solid rgba(53, 198, 255, 0.45);
      border-radius: 6px;
      transition:
        background 0.15s,
        color 0.15s;
      &:hover {
        color: #04121c;
        background: #35c6ff;
      }
      &:disabled {
        opacity: 0.6;
        cursor: wait;
      }
    }
  }
}
</style>
