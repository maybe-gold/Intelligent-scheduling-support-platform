/**
 * 虚构地图生成器：云岭省（省界 + 9 地市 + 8 口岸坐标）
 *
 * 算法：
 * 1. 省界：椭圆基形 + 种子正弦扰动 → 凸包 → Chaikin 平滑两轮（自然海岸感）
 * 2. 地市：省内 9 个种子点 Voronoi 分割 → Sutherland-Hodgman 裁剪到省界
 * 3. 口岸：省界南缘按弧长等距取 8 个点
 *
 * 确定性：mulberry32(2026) 固定种子，重跑输出完全一致。
 * 产物：public/geo/yunling.json（echarts registerMap 直接可用）
 *      public/geo/ports.json（前后端口岸坐标同源）
 *      public/geo/cities/<adcode>.json（各地市下钻，M6 使用）
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Delaunay } from "d3-delaunay";
import { polygonContains } from "d3-polygon";

// ---------- 可复现随机 ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const jitter = (v, amp) => v + (rand() - 0.5) * 2 * amp;

// ---------- 几何工具 ----------
function convexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function chaikin(points, rounds = 2) {
  let pts = points;
  for (let r = 0; r < rounds; r++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    pts = next;
  }
  return pts;
}

// Sutherland-Hodgman：多边形 clip 到凸 clipper 内
function clipToConvex(subject, clipper) {
  let output = subject;
  const n = clipper.length;
  for (let i = 0; i < n && output.length; i++) {
    const A = clipper[i];
    const B = clipper[(i + 1) % n];
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const P = input[j];
      const Q = input[(j + 1) % input.length];
      const sideP = (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]);
      const sideQ = (B[0] - A[0]) * (Q[1] - A[1]) - (B[1] - A[1]) * (Q[0] - A[0]);
      if (sideP >= 0) output.push(P);
      if ((sideP >= 0 && sideQ < 0) || (sideP < 0 && sideQ >= 0)) {
        const t = sideP / (sideP - sideQ);
        output.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]);
      }
    }
  }
  return output;
}

// ---------- 1. 省界 ----------
const CENTER = [105.5, 24.2];
const RX = 3.1;
const RY = 2.0;
const TILT = (-16 * Math.PI) / 180;

const rawPts = [];
const N = 96;
const harmonics = [
  { k: 3, amp: 0.18, phase: rand() * Math.PI * 2 },
  { k: 7, amp: 0.09, phase: rand() * Math.PI * 2 },
  { k: 13, amp: 0.05, phase: rand() * Math.PI * 2 }
];
for (let i = 0; i < N; i++) {
  const theta = (i / N) * Math.PI * 2;
  let r = 1;
  for (const h of harmonics) r += h.amp * Math.sin(h.k * theta + h.phase);
  const x0 = Math.cos(theta) * RX * r;
  const y0 = Math.sin(theta) * RY * r;
  const x = CENTER[0] + x0 * Math.cos(TILT) - y0 * Math.sin(TILT);
  const y = CENTER[1] + x0 * Math.sin(TILT) + y0 * Math.cos(TILT);
  rawPts.push([Number(x.toFixed(4)), Number(y.toFixed(4))]);
}
const hull = convexHull(rawPts);
const provinceRing = chaikin(hull, 2); // ~平滑省界（凸）

// ---------- 2. 9 地市 Voronoi ----------
const cityDefs = [
  { name: "云麓市", adcode: "730100", seed: CENTER },
  { name: "星原市", adcode: "730200", seed: [CENTER[0] + 1.7, CENTER[1] + 0.9] },
  { name: "望川市", adcode: "730300", seed: [CENTER[0] - 1.4, CENTER[1] + 1.1] },
  { name: "白泽市", adcode: "730400", seed: [CENTER[0] + 0.4, CENTER[1] + 1.6] },
  { name: "玄湖市", adcode: "730500", seed: [CENTER[0] - 2.0, CENTER[1] - 0.3] },
  { name: "青岚市", adcode: "730600", seed: [CENTER[0] + 2.1, CENTER[1] - 0.6] },
  { name: "临溪市", adcode: "730700", seed: [CENTER[0] - 0.9, CENTER[1] - 1.4] },
  { name: "赤原市", adcode: "730800", seed: [CENTER[0] + 1.1, CENTER[1] - 1.6] },
  { name: "雁回市", adcode: "730900", seed: [CENTER[0] - 2.2, CENTER[1] + 0.6] }
];

// Voronoi 需要外围大盒子包住全省
const box = [
  [CENTER[0] - 5.5, CENTER[1] - 4.0],
  [CENTER[0] + 5.5, CENTER[1] - 4.0],
  [CENTER[0] + 5.5, CENTER[1] + 4.0],
  [CENTER[0] - 5.5, CENTER[1] + 4.0]
];
const delaunay = Delaunay.from(cityDefs.map((c) => c.seed));
const voronoi = delaunay.voronoi([
  box[0][0], box[0][1], box[2][0], box[2][1]
]);

const cityFeatures = [];
for (let i = 0; i < cityDefs.length; i++) {
  let cell = voronoi.cellPolygon(i);
  if (!cell) continue;
  cell = cell.slice(0, -1); // d3 返回闭合环，去尾
  const clipped = clipToConvex(cell, hull);
  if (clipped.length < 3) continue;
  const ring = chaikin(clipped, 1).map(([x, y]) => [
    Number(x.toFixed(4)),
    Number(y.toFixed(4))
  ]);
  // GeoJSON 面环需闭合
  const closed = [...ring, ring[0]];
  cityFeatures.push({
    type: "Feature",
    properties: {
      name: cityDefs[i].name,
      adcode: cityDefs[i].adcode,
      center: [
        Number(cityDefs[i].seed[0].toFixed(4)),
        Number(cityDefs[i].seed[1].toFixed(4))
      ]
    },
    geometry: { type: "Polygon", coordinates: [closed] }
  });
}

const provinceGeoJson = {
  type: "FeatureCollection",
  features: cityFeatures,
  _province: { name: "云岭省", adcode: "730000" }
};

// ---------- 3. 8 口岸（省界南缘弧长等距） ----------
// 找省界上 y 最低的一段弧：按顶点序，取 y < CENTER[1] - RY*0.35 的连续弧段
const below = provinceRing
  .map((p, i) => ({ p, i }))
  .filter(({ p }) => p[1] < CENTER[1] - RY * 0.35);
// below 可能跨首尾断开成两段，取最长连续段
const segments = [];
let cur = [];
let prevIdx = -2;
for (const { p, i } of below) {
  if (i !== prevIdx + 1 && cur.length) {
    segments.push(cur);
    cur = [];
  }
  cur.push(p);
  prevIdx = i;
}
if (cur.length) segments.push(cur);
segments.sort((a, b) => b.length - a.length);
const southArc = segments[0];

const portDefs = [
  { code: "XSMG", name: "星门港", designCapacity: 1200, channelCount: 12, city: "730100" },
  { code: "XSWC", name: "望川港", designCapacity: 1200, channelCount: 10, city: "730300" },
  { code: "XSQY", name: "青崖港", designCapacity: 2500, channelCount: 14, city: "730600" },
  { code: "XSBL", name: "白鹿港", designCapacity: 200, channelCount: 4, city: "730400" },
  { code: "XSYG", name: "雁归港", designCapacity: 300, channelCount: 6, city: "730900" },
  { code: "XSXY", name: "临渊港", designCapacity: 900, channelCount: 8, city: "730700" },
  { code: "XSTQ", name: "铁泉港", designCapacity: 60, channelCount: 2, city: "730800" },
  { code: "XSSZ", name: "沙洲港", designCapacity: 80, channelCount: 3, city: "730200" }
];

// 弧长参数化
const cum = [0];
for (let i = 1; i < southArc.length; i++) {
  const dx = southArc[i][0] - southArc[i - 1][0];
  const dy = southArc[i][1] - southArc[i - 1][1];
  cum.push(cum[i - 1] + Math.hypot(dx, dy));
}
const totalLen = cum[cum.length - 1];
function pointAtLen(L) {
  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= L) {
      const t = (L - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [
        southArc[i - 1][0] + t * (southArc[i][0] - southArc[i - 1][0]),
        southArc[i - 1][1] + t * (southArc[i][1] - southArc[i - 1][1])
      ];
    }
  }
  return southArc[southArc.length - 1];
}

const ports = portDefs.map((pd, idx) => {
  const L = ((idx + 0.5) / portDefs.length) * totalLen;
  const [lon, lat] = pointAtLen(L);
  // 口岸点略微向内偏移，避免压边线
  const lonIn = lon - (lon - CENTER[0]) * 0.03;
  const latIn = lat - (lat - CENTER[1]) * 0.03;
  return {
    ...pd,
    lon: Number(lonIn.toFixed(4)),
    lat: Number(latIn.toFixed(4))
  };
});

// ---------- 4. 地市下钻（每市 3~5 区县，粗粒度即可，M6 使用） ----------
function genCityDetail(cityIdx) {
  const parent = cityFeatures[cityIdx];
  const ring = parent.geometry.coordinates[0].slice(0, -1);
  const [cx, cy] = parent.properties.center;
  const n = 3 + Math.floor(rand() * 3); // 3~5
  const seeds = Array.from({ length: n }, (_, i) => {
    const ang = (i / n) * Math.PI * 2 + rand() * 0.5;
    const r = 0.25 + rand() * 0.4;
    return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
  });
  const del = Delaunay.from(seeds);
  const bbox = [
    Math.min(...ring.map((p) => p[0])) - 0.5,
    Math.min(...ring.map((p) => p[1])) - 0.5,
    Math.max(...ring.map((p) => p[0])) + 0.5,
    Math.max(...ring.map((p) => p[1])) + 0.5
  ];
  const vor = del.voronoi(bbox);
  const districts = [];
  const dNames = ["东湖区", "西区", "南区", "北区", "中心区", "沿港区", "高新区"];
  for (let i = 0; i < n; i++) {
    let cell = vor.cellPolygon(i);
    if (!cell) continue;
    cell = cell.slice(0, -1);
    // 裁剪到父市环（父市环可能非严格凸，用质心包含法近似：逐点在父环内或距边很近则保留）
    const inParent = cell.filter(
      (p) => polygonContains(ring, p) || distanceToRing(p, ring) < 0.06
    );
    if (inParent.length < 3) continue;
    const dring = [...inParent, inParent[0]];
    districts.push({
      type: "Feature",
      properties: {
        name: dNames[i % dNames.length],
        adcode: parent.properties.adcode + String(i + 1).padStart(2, "0"),
        center: seeds[i]
      },
      geometry: { type: "Polygon", coordinates: [dring] }
    });
  }
  return { type: "FeatureCollection", features: districts };
}
function distanceToRing(p, ring) {
  let min = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const t = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) /
          ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1)
      )
    );
    const px = a[0] + t * (b[0] - a[0]);
    const py = a[1] + t * (b[1] - a[1]);
    min = Math.min(min, Math.hypot(p[0] - px, p[1] - py));
  }
  return min;
}

// ---------- 输出 ----------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../src/assets/geo");
mkdirSync(path.join(outDir, "cities"), { recursive: true });

writeFileSync(path.join(outDir, "yunling.json"), JSON.stringify(provinceGeoJson));
writeFileSync(path.join(outDir, "ports.json"), JSON.stringify(ports, null, 2));
cityFeatures.forEach((f, i) => {
  writeFileSync(
    path.join(outDir, "cities", `${f.properties.adcode}.json`),
    JSON.stringify(genCityDetail(i))
  );
});

console.log(
  `✓ 云岭省 GeoJSON 已生成：${cityFeatures.length} 地市 / ${ports.length} 口岸`
);
ports.forEach((p) =>
  console.log(`  - ${p.name} ${p.code} (${p.lon}, ${p.lat}) 能力${p.designCapacity}辆/日`)
);
