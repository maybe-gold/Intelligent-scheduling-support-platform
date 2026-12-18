// 三维模型清单（单一事实源）：构建时扫描 src/assets/models 自动生成。
// 国门大屏用 MODEL_OPTIONS 渲染下拉；首页用它做空闲预取（提前拉取默认模型）。
const modelFiles = import.meta.glob("@/assets/models/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const MODEL_LABELS: Record<string, string> = {
  "motor-lodge-with-pool": "汽车旅馆（泳池）",
  "boston-old-town": "波士顿老城街区",
  "new-orleans-old-quarter": "新奥尔良老城区",
  "washington-national-mall": "华盛顿国家广场",
  "nuclear-power-plant": "核电厂",
};

// 下拉白名单：只上架这些模型（顺序 = 下拉顺序）；文件夹里其余模型保留但不上架
const MODEL_WHITELIST = [
  "new-orleans-old-quarter",
  "boston-old-town",
  "nuclear-power-plant",
  "washington-national-mall",
  "motor-lodge-with-pool",
];

export const MODEL_OPTIONS = MODEL_WHITELIST.flatMap((base) => {
  const hit = Object.entries(modelFiles).find(([path]) =>
    path.includes(`/${base}.glb`),
  );
  return hit ? [{ label: MODEL_LABELS[base] || base, value: hit[1] }] : [];
});

export const DEFAULT_MODEL_VALUE =
  MODEL_OPTIONS.find((o) => o.value.includes("new-orleans-old-quarter"))
    ?.value ??
  MODEL_OPTIONS[0]?.value ??
  "";

/** 按 glbKey（文件名不含扩展名）取模型 URL；找不到返回空串 */
export function getModelUrlByKey(glbKey: string): string {
  return MODEL_OPTIONS.find((o) => o.value.includes(`/${glbKey}.glb`))?.value ?? "";
}

// —— 编辑器模型库（副通道数字孪生）：src/assets/model 下的场站设备模型 ——
const editorFiles = import.meta.glob("@/assets/model/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export interface EditorModelOption {
  key: string;
  label: string;
  value: string;
}

// 编辑器模型库中文名（按模型内容命名；未匹配的回退为文件名）
const EDITOR_MODEL_LABELS: Record<string, string> = {
  "cantilever-crossing-signal": "悬臂道口信号机",
  "gambrel-barn": "复折顶谷仓",
  "grain-bin": "立式储粮筒仓",
  "lineside-equipment-cabinet": "沿线设备机柜",
  "machine-shed": "机械棚屋",
  "mining-haul-truck": "矿用运输卡车",
  "poultry-house": "禽舍",
  "signal-box": "铁路信号楼",
  "signal-gantry": "信号龙门架",
  "substation-gantry": "变电站门型架",
  "substation-power-transformer": "变电站变压器",
  "wooden-crossing-gates": "木制道口栏门",
};

export const EDITOR_MODEL_OPTIONS: EditorModelOption[] = Object.entries(
  editorFiles,
).map(([path, url]) => {
  const key = path.split("/").pop()!.replace(/\.glb$/, "");
  return { key, label: EDITOR_MODEL_LABELS[key] || key, value: url };
});

export function getEditorModelUrlByKey(key: string): string {
  return editorFiles[`/src/assets/model/${key}.glb`] ?? "";
}
