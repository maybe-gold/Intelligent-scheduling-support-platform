// 地图底座配置（单一事实源，均来自 .env，见 env.example）
// VITE_MAP_PROVIDER: google | tianditu —— 按演示环境网络切换底图引擎
//   google:   国际部署/可访问 maps.googleapis.com 时使用（默认）
//   tianditu: 国内网络演示使用
export type MapProvider = "google" | "tianditu";

export const MAP_PROVIDER: MapProvider =
  (import.meta.env.VITE_MAP_PROVIDER as MapProvider) === "tianditu"
    ? "tianditu"
    : "google";

export const GOOGLE_MAP_KEY = (import.meta.env.VITE_GOOGLE_MAP_KEY as string) || "";
export const TIANDITU_KEY = (import.meta.env.VITE_TIANDITU_KEY as string) || "";

// 默认视野：中心点（默认昆明市）与缩放层级（默认 6 级，全省视野）
export const MAP_CENTER = {
  lng: Number(import.meta.env.VITE_MAP_CENTER_LNG) || 102.712251,
  lat: Number(import.meta.env.VITE_MAP_CENTER_LAT) || 25.040609
};
export const MAP_ZOOM = Number(import.meta.env.VITE_MAP_ZOOM) || 6;
