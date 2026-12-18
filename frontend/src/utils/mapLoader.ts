// 卫星地图引擎脚本加载器（天地图 / Google Maps，组件间共享）
// 密钥来源：frontend/.env（见 env.example），由调用方传入

/** 并发去重：多个组件同时调用时共享同一次注入 */
let tdtPromise: Promise<void> | null = null;

/** 动态注入天地图 JS API 4.0（失败自动重试，同页同 key 只注入一次） */
export function loadTdtScript(key: string): Promise<void> {
  if ((window as any).T) return Promise.resolve();
  if (tdtPromise) return tdtPromise;
  // 对 api.tianditu.gov.cn 的首次冷连接（DNS + TLS 建连）在国内网络下偶发超时，
  // 不重试的话用户第一次打开地图页就会看到"脚本加载失败"，刷新一次才好
  tdtPromise = new Promise<void>((resolve, reject) => {
    const attempt = (retriesLeft: number) => {
      const s = document.createElement("script");
      s.src = `https://api.tianditu.gov.cn/api?v=4.0&tk=${encodeURIComponent(key)}`;
      s.onload = () => resolve();
      s.onerror = () => {
        s.remove(); // 清掉失败标签，不在 <head> 里留死脚本
        if (retriesLeft > 0) {
          setTimeout(() => attempt(retriesLeft - 1), 1200);
        } else {
          tdtPromise = null; // 彻底失败：复位共享态，下次进入页面可重新尝试
          reject(new Error("tianditu script load failed"));
        }
      };
      document.head.appendChild(s);
    };
    attempt(2); // 首次 + 2 次重试，间隔 1.2s
  });
  return tdtPromise;
}

/** 动态注入 Google Maps JS API（callback 模式） */
export function loadGoogleScript(key: string): Promise<void> {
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

/** 卫星混合底图相机图标（data URI SVG，天地图/谷歌通用） */
export function cameraIconUri(color = "#35c6ff"): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">` +
    `<circle cx="18" cy="18" r="15" fill="rgba(6,42,71,0.92)" stroke="${color}" stroke-width="1.5"/>` +
    `<rect x="10" y="14" width="12" height="8.5" rx="1.5" fill="${color}"/>` +
    `<path d="M23 15.5 L28 13 L28 21 L23 18.5 Z" fill="${color}"/>` +
    `<circle cx="16" cy="18" r="2" fill="#062038"/>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
