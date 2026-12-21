// 卫星地图引擎脚本加载器（天地图 / Google Maps，组件间共享）
// 密钥来源：frontend/.env（见 env.example），由调用方传入
//
// 可靠性设计（"首次概率性加载失败"的主要来源是冷连接竞态）：
// 1. preconnect 预热：注入 <link rel=preconnect>，DNS + TLS 握手提前进行
// 2. 首次尝试延时 1s：页面渲染与预连接先行，避开与首屏数据请求的竞态
// 3. 失败指数退避重试（间隔 0/2/4/8s 共 4 次），单次尝试 12s 超时防挂死
// 4. 彻底失败后复位共享态：组件的「重试连接」按钮可重新走完整流程

const TIMEOUT_PER_ATTEMPT = 12000;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 天地图核心构造器是否就绪（bootstrap 是异步多模块加载，onload ≠ 可用） */
function isTdtCoreReady(): boolean {
  const T = (window as any).T;
  return !!(T && T.Map && T.Label && T.Marker && T.LngLat && T.InfoWindow);
}

/** 注入 preconnect / dns-prefetch 预热连接（幂等） */
function injectPreconnect(host: string, marker: string) {
  // dataset 写入驼峰 key 会落成 data-tdt-preconnect 形式，选择器用同一小写形式
  if (document.querySelector(`link[data-${marker.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}]`)) return;
  const pre = document.createElement("link");
  pre.rel = "preconnect";
  pre.href = host;
  pre.dataset[marker] = "1";
  const dns = document.createElement("link");
  dns.rel = "dns-prefetch";
  dns.href = host;
  document.head.append(dns, pre);
}

/** 注入单个 script 并等待加载完成，带超时防挂死 */
function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (ok) return resolve();
      s.remove(); // 清掉失败标签，不在 <head> 里留死脚本
      reject(new Error("script load failed or timeout"));
    };
    const timer = setTimeout(() => finish(false), TIMEOUT_PER_ATTEMPT);
    s.onload = () => finish(true);
    s.onerror = () => finish(false);
    s.src = src;
    document.head.appendChild(s);
  });
}

/** 并发去重：多个组件同时调用时共享同一次加载 */
let tdtPromise: Promise<void> | null = null;

/** 动态注入天地图 JS API 4.0（延时 + 指数退避重试，同页同 key 只注入一次） */
export function loadTdtScript(key: string): Promise<void> {
  // 快速路径必须是"核心类完整就绪"而非仅 window.T 存在——
  // 引导脚本会先定义 T、异步补齐核心模块，部分失败后 window.T 残留
  // 会让「重试连接」立即假成功，initMap 依旧抛 T.Label is not a constructor
  if (isTdtCoreReady()) return Promise.resolve();
  if (tdtPromise) return tdtPromise;
  injectPreconnect("https://api.tianditu.gov.cn", "tdtPreconnect");
  tdtPromise = (async () => {
    // 首次尝试前延时：preconnect 的 DNS/TLS 预热先行，避开冷启动竞态
    await wait(1000);
    const gaps = [0, 2000, 4000, 8000]; // 重试间隔（ms），总耐心窗口约 30s
    let lastErr: unknown;
    for (let i = 0; i < gaps.length; i++) {
      await wait(gaps[i]);
      try {
        await injectScript(
          `https://api.tianditu.gov.cn/api?v=4.0&tk=${encodeURIComponent(key)}`,
        );
        // 关键：api?v=4.0 是引导加载器，onload 后它还会异步追加注入核心模块
        // （tianditu4.0 / components / service，走的甚至是 http://）。
        // 轮询等待关键构造器就绪再返回，否则 initMap 拿到的 T 缺类，
        // 概率性抛 "T.Label is not a constructor"（首次冷加载失败的主因）
        const t0 = Date.now();
        while (!isTdtCoreReady()) {
          if (Date.now() - t0 > 10000) {
            throw new Error("tianditu core modules not ready");
          }
          await wait(100);
        }
        return;
      } catch (e) {
        lastErr = e;
      }
    }
    tdtPromise = null; // 彻底失败：复位共享态，页面「重试连接」可重新走完整流程
    throw lastErr instanceof Error ? lastErr : new Error("tianditu script load failed");
  })();
  return tdtPromise;
}

/** Google Maps 加载器（callback 模式），同样的预热 + 重试策略 */
let gmapPromise: Promise<void> | null = null;

export function loadGoogleScript(key: string): Promise<void> {
  const w = window as any;
  if (w.google?.maps) return Promise.resolve();
  if (gmapPromise) return gmapPromise;
  injectPreconnect("https://maps.googleapis.com", "gmapPreconnect");
  gmapPromise = (async () => {
    await wait(600);
    const gaps = [0, 2000, 4000];
    let lastErr: unknown;
    for (let i = 0; i < gaps.length; i++) {
      // 尝试间复查：上次尝试的脚本可能在超时后才加载完成
      if (w.google?.maps) return;
      await wait(gaps[i]);
      try {
        // callback 模式：必须等 __gmapReady（API 就绪）才算成功，
        // script 的 onload 只代表文件下载完成
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          let done = false;
          const finish = (ok: boolean) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            if (ok) return resolve();
            s.remove();
            reject(new Error("google maps load failed or timeout"));
          };
          const timer = setTimeout(() => finish(false), TIMEOUT_PER_ATTEMPT);
          w.__gmapReady = () => finish(true);
          s.onload = () => {
            /* 下载完成 ≠ API 就绪，等待 __gmapReady */
          };
          s.onerror = () => finish(false);
          s.async = true;
          s.src =
            `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
            `&language=zh-CN&region=CN&callback=__gmapReady&loading=async`;
          document.head.appendChild(s);
        });
        return;
      } catch (e) {
        lastErr = e;
      }
    }
    gmapPromise = null;
    throw lastErr instanceof Error ? lastErr : new Error("google maps script load failed");
  })();
  return gmapPromise;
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
