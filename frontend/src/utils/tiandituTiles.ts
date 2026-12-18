// 天地图卫星瓦片工具：按场景 bbox 拉取卫星影像瓦片并拼接为一张地面贴图，
// 供数字孪生场景（TwinScene）作为 three.js 地面纹理使用。
// 瓦片服务：DataServer?T=img_w（卫星影像），key 来自 frontend/.env 的 VITE_TIANDITU_KEY。
// 说明：瓦片 URL 固定 → 浏览器自带 HTTP 缓存，重复打开不消耗天地图配额。
import { TIANDITU_KEY } from "@/config/map";

export interface GroundImage {
  canvas: HTMLCanvasElement;
  /** 拼图覆盖的经纬度范围（瓦片对齐，略大于场景 bbox） */
  west: number;
  south: number;
  east: number;
  north: number;
}

/** 标准 slippy 瓦片坐标（zoom z 下 lng/lat → x/y） */
function lngLatToTile(lng: number, lat: number, z: number) {
  const n = Math.pow(2, z);
  const clamped = Math.min(Math.max(lat, -85.0511), 85.0511);
  const rad = (clamped * Math.PI) / 180;
  return {
    x: Math.floor(((lng + 180) / 360) * n),
    y: Math.floor(
      ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
    ),
  };
}

/** 瓦片 y → 纬度（拼图 bbox 南北边界用） */
function tileYToLat(y: number, z: number) {
  const n = Math.pow(2, z);
  return (Math.atan(Math.sinh((Math.PI * (1 - (2 * y)) / n))) * 180) / Math.PI;
}

/** 加载单块瓦片（跨域匿名模式；失败自动换子域重试一次） */
function loadTile(x: number, y: number, z: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const tryLoad = (sub: number, second: boolean) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () =>
        second ? reject(new Error("tile failed")) : tryLoad((sub + 1) % 8, true);
      img.src = `https://t${sub}.tianditu.gov.cn/DataServer?T=img_w&x=${x}&y=${y}&l=${z}&tk=${TIANDITU_KEY}`;
    };
    tryLoad(x % 8, false);
  });
}

/**
 * 拉取场景区域（中心 ± spanDeg/2）的卫星影像并拼接为一张 canvas。
 * zoom 默认 17（约 0.6m/px，街道级清晰度）；天地图单瓦片 256px。
 */
export async function fetchGroundImage(
  centerLng: number,
  centerLat: number,
  spanDeg: number,
  zoom = 18, // 天地图最高 18 级：地面纹理按上限取，支撑相机拉近到街景级
): Promise<GroundImage> {
  const half = spanDeg / 2;
  const sw = lngLatToTile(centerLng - half, centerLat - half, zoom);
  const ne = lngLatToTile(centerLng + half, centerLat + half, zoom);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let x = sw.x; x <= ne.x; x++) xs.push(x);
  for (let y = ne.y; y <= sw.y; y++) ys.push(y); // slippy y 向南递增

  const canvas = document.createElement("canvas");
  canvas.width = xs.length * 256;
  canvas.height = ys.length * 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d context unavailable");
  ctx.fillStyle = "#0a2030";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const jobs: Promise<void>[] = [];
  xs.forEach((x, xi) => {
    ys.forEach((y, yi) => {
      jobs.push(
        loadTile(x, y, zoom)
          .then((img) => ctx.drawImage(img, xi * 256, yi * 256))
          .catch(() => {
            /* 单块失败保留底色，不阻塞整体 */
          }),
      );
    });
  });
  await Promise.all(jobs);

  const n = Math.pow(2, zoom);
  return {
    canvas,
    west: (xs[0] / n) * 360 - 180,
    east: ((xs[xs.length - 1] + 1) / n) * 360 - 180,
    north: tileYToLat(ys[0], zoom),
    south: tileYToLat(ys[ys.length - 1] + 1, zoom),
  };
}
