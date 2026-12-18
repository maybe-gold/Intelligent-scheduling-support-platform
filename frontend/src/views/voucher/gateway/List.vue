<template>
  <ScreenLayout :title="`${portName} 国门大屏`" :show-select="false">
    <div class="gw-body">
      <!-- 双通道 tab -->
      <div class="gw-tabs">
        <a-radio-group
          v-model:value="lane"
          size="small"
          button-style="solid"
          @change="router.replace({ query: {} })"
        >
          <a-radio-button value="main">{{ portName }}主通道</a-radio-button>
          <a-radio-button value="second"
            >{{ portName }}副通道（浦寨示意）</a-radio-button
          >
        </a-radio-group>
        <a-button size="small" class="gw-ai-btn" @click="openAI">
          <robot-outlined /> AI 趋势分析
        </a-button>
      </div>

      <div class="gw-main">
        <!-- 左3图 -->
        <div class="gw-col">
          <div class="gw-cell">
            <PanelBox title="当日出入境车辆统计"
              ><Chart :option="chartOne" v-if="chartOne"
            /></PanelBox>
          </div>
          <div class="gw-cell">
            <PanelBox title="预约与已通关"
              ><Chart :option="chartTwo" v-if="chartTwo"
            /></PanelBox>
          </div>
          <div class="gw-cell gw-ai-cell">
            <PanelBox title="口岸运行趋势分析">
              <Chart :option="chartThree" v-if="chartThree" />
              <div class="gw-ai-entry" @click="openAI">
                <robot-outlined /> AI 智能分析
              </div>
            </PanelBox>
          </div>
        </div>

        <!-- 中央三维模型场景 -->
        <div class="gw-center">
          <div v-if="lane === 'main'" class="gw-scene">
            <!-- Three.js GLB 三维模型（模型/天气可切换） -->
            <div class="gw-view-switch">
              <a-select
                v-model:value="glbSrc"
                :options="MODEL_OPTIONS"
                size="small"
                class="gw-glb-select"
                placeholder="选择模型"
              />
              <a-select
                v-model:value="weather"
                :options="WEATHER_OPTIONS"
                size="small"
                class="gw-weather-select"
                placeholder="选择天气"
              />
            </div>
            <div class="gw-glb-wrap">
              <SceneGLB
                :src="glbSrc"
                :markers="currentMarkers"
                :cameras="currentCameras"
                :weather="weather"
                :loading-name="glbLabel"
                @zoneClick="onZoneClick"
                @cameraClick="onCameraClick"
              />
              <div class="gw-glb-counter">
                {{ portName }} · 今日出境放行 <b>{{ sceneCount.out }}</b> 辆 ·
                入境 <b>{{ sceneCount.in }}</b> 辆
              </div>
            </div>
          </div>
          <div v-else class="gw-scene panorama">
            <!-- 副通道：数字孪生 3D 场景（天地图卫星地面 + 配置模型落位） -->
            <TwinScene
              v-if="twinScene"
              :scene="twinScene"
              @modelClick="onTwinModelClick"
            />
            <div v-else class="pano-map">
              <div class="pano-title">场景尚未配置</div>
              <div class="pano-tip">点击右上「编辑场景」放置模型</div>
              <div class="pano-ground"></div>
            </div>
            <button class="tw-edit-btn" @click="router.push('/twin/editor')">
              ⚙ 编辑场景
            </button>
          </div>
          <!-- 页脚四调度弹窗 -->
          <div class="gw-footer">
            <a-button size="small" @click="openTask"
              ><send-outlined /> 任务下发</a-button
            >
            <a-button size="small" @click="openSms"
              ><mail-outlined /> 短信提醒</a-button
            >
            <a-button size="small" @click="openVideo"
              ><video-camera-outlined /> 视频调度</a-button
            >
            <a-button size="small" @click="openLine"
              ><notification-outlined /> 一键通知</a-button
            >
          </div>
        </div>

        <!-- 右3图 -->
        <div class="gw-col">
          <div class="gw-cell">
            <PanelBox
              title="口岸预警情况"
              :show-more="true"
              more-text="明细"
              @more="openWarnDetail"
              ><Chart :option="chartFour" v-if="chartFour"
            /></PanelBox>
          </div>
          <div class="gw-cell">
            <PanelBox title="通行时效监控"
              ><Chart :option="chartFive" v-if="chartFive"
            /></PanelBox>
          </div>
          <div class="gw-cell">
            <PanelBox title="通道车辆通行情况"
              ><Chart :option="chartSix" v-if="chartSix"
            /></PanelBox>
          </div>
        </div>
      </div>
    </div>

    <!-- AI 分析弹窗 -->
    <a-modal
      v-model:visible="aiVisible"
      title="AI 智能趋势分析"
      width="680px"
      :footer="null"
    >
      <div class="ai-box">
        <div class="ai-header">
          <robot-outlined class="ai-icon" /> {{ portName }} ·
          {{ lane === "main" ? "主通道" : "副通道" }} 运行态势解读
        </div>
        <div class="ai-text" ref="aiTextRef">
          {{ aiText }}<span class="ai-cursor" v-if="aiTyping">|</span>
        </div>
        <div class="ai-actions">
          <a-button size="small" @click="speakAI" :disabled="!aiDone"
            ><sound-outlined /> 语音播报</a-button
          >
          <a-button size="small" @click="regenAI"
            ><reload-outlined /> 重新生成</a-button
          >
        </div>
      </div>
    </a-modal>

    <!-- 区域下钻明细 -->
    <IndicatorModal
      ref="zoneDetailRef"
      :title="zoneDetailCfg.title"
      :detail-url="zoneDetailCfg.url"
      :metric-name="zoneDetailCfg.name"
      :formula="zoneDetailCfg.formula"
      :columns="zoneDetailCfg.columns"
      :fixed-params="{ port }"
    />

    <!-- 摄像头实时画面（demo：canvas 模拟监控流；接真实流时换 video 标签） -->
    <a-modal
      v-model:visible="camVisible"
      :title="`实时监控 · ${activeCam?.name ?? ''}`"
      :footer="null"
      width="760px"
      class="cam-modal"
    >
      <div class="cam-stage">
        <canvas
          ref="camCanvas"
          width="640"
          height="360"
          class="cam-canvas"
        ></canvas>
        <div class="cam-osd">
          <span class="cam-rec">● REC</span>
          <span class="cam-osd-name">{{ activeCam?.name }}</span>
          <span class="cam-clock">{{ camClock }}</span>
        </div>
      </div>
    </a-modal>

    <!-- 四类调度弹窗（任务/短信/视频会商/一键通知） -->
    <DispatchDialogs
      ref="dispatchRef"
      :port-code="port"
      :port-name="portName"
      :appoint-count="appointCount"
    />
  </ScreenLayout>
</template>

<script setup lang="ts">
import {
  MailOutlined,
  NotificationOutlined,
  ReloadOutlined,
  RobotOutlined,
  SendOutlined,
  SoundOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons-vue";
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { usePolling } from "@/hooks/usePolling";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import SceneGLB from "@/components/screen/SceneGLB.vue";
import TwinScene from "@/components/screen/TwinScene.vue";
import type { GlbCamera, Weather } from "@/components/screen/SceneGLB.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import Chart from "@/components/chart/Chart.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";
import DispatchDialogs from "./DispatchDialogs.vue";
import { MODEL_OPTIONS, DEFAULT_MODEL_VALUE } from "@/config/models";

// 主通道三维模型：清单统一在 @/config/models 维护（首页空闲预取也用它）
const MARKER_MODEL_VALUE = DEFAULT_MODEL_VALUE; // 业务点位标注按新奥尔良模型调校
const glbSrc = ref(DEFAULT_MODEL_VALUE);
const glbLabel = computed(
  () => MODEL_OPTIONS.find((o) => o.value === glbSrc.value)?.label ?? ""
);
const MODEL_MARKERS = [
  { key: "oneGate", name: "一道卡 · 入场核放", fx: 0.12, fy: 0.45, fz: 0.15 },
  { key: "passArea", name: "通行区 · 待检通道", fx: 0.5, fy: 0.62, fz: 0.45 },
  { key: "verify", name: "查验区 · 机检查验", fx: 0.82, fy: 0.55, fz: 0.25 },
  { key: "twoGate", name: "二道卡 · 出境放行", fx: 0.88, fy: 0.4, fz: 0.75 },
  { key: "yard", name: "堆场 · 监管场站", fx: 0.3, fy: 0.52, fz: 0.85 },
];
// 摄像头监控点位（demo）：仅在「汽车旅馆（泳池）」模型上显示，坐标为取点实测
const MODEL_CAMERAS: GlbCamera[] = [
  { key: "cam-entry", name: "入口监控 ", fx: 0.888, fy: 0.605, fz: 0.815 },
  { key: "cam-yard", name: "全景监控 · 场站", fx: 0.304, fy: 0.293, fz: 0.388 },
];
const currentCameras = computed(() =>
  glbSrc.value.includes("motor-lodge-with-pool") ? MODEL_CAMERAS : [],
);

// —— 摄像头实时画面（demo）：canvas 模拟监控噪点画面 + OSD 时间戳/REC；
//    接入真实流时把弹窗里的 <canvas> 换成 <video :src="流地址">，OSD 叠层照用 ——
const camVisible = ref(false);
const activeCam = ref<GlbCamera | null>(null);
const camCanvas = ref<HTMLCanvasElement>();
const camClock = ref("");
let camRaf = 0;
let camClockTimer: ReturnType<typeof setInterval> | null = null;

function onCameraClick(cam: GlbCamera) {
  activeCam.value = cam;
  camVisible.value = true;
}

function tickCamClock() {
  camClock.value = new Date().toLocaleString("zh-CN", { hour12: false });
}

watch(camVisible, (open) => {
  if (open) {
    nextTick(() => startCamFeed());
    tickCamClock();
    camClockTimer = setInterval(tickCamClock, 1000);
  } else {
    cancelAnimationFrame(camRaf);
    if (camClockTimer) clearInterval(camClockTimer);
    camClockTimer = null;
  }
});

function startCamFeed() {
  const c = camCanvas.value;
  if (!c) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const start = performance.now();
  const loop = (now: number) => {
    if (!camVisible.value) return;
    drawCamFeed(ctx, c.width, c.height, (now - start) / 1000);
    camRaf = requestAnimationFrame(loop);
  };
  camRaf = requestAnimationFrame(loop);
}

function drawCamFeed(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
) {
  // 监控噪点底：暗绿灰底色 + 随机噪声（演示用模拟画面）
  ctx.fillStyle = "#0d1f16";
  ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = Math.random() * 60;
    d[i] = 20 + n;
    d[i + 1] = 60 + n * 1.4;
    d[i + 2] = 45 + n;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // 滚动扫描亮带：模拟老式监控的隔行扫描感
  const y = ((t * 90) % (h + 60)) - 30;
  const g = ctx.createLinearGradient(0, y, 0, y + 60);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(180, 255, 200, 0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, 60);
}
const currentMarkers = computed(() =>
  MARKER_MODEL_VALUE && glbSrc.value === MARKER_MODEL_VALUE
    ? MODEL_MARKERS
    : [],
);

// 天气系统：天空盒配色 / 雾 / 光照 / 粒子（雨丝 / 雪花）联动切换
const WEATHER_OPTIONS = [
  { label: "☀️ 晴天", value: "sunny" },
  { label: "🌧️ 雨天", value: "rainy" },
  { label: "⛈️ 雷暴", value: "storm" },
  { label: "🌫️ 浓雾", value: "foggy" },
  { label: "❄️ 雪天", value: "snowy" },
  { label: "🌅 晚霞", value: "dusk" },
];
const weather = ref<Weather>("sunny");

const route = useRoute();
const router = useRouter();
const port = computed(() => (route.query.port as string) || "XSMG");
const PORT_NAMES: Record<string, string> = {
  XSMG: "星门港",
  XSWC: "望川港",
  XSQY: "青崖港",
  XSBL: "白鹿港",
  XSYG: "雁归港",
  XSXY: "临渊港",
  XSTQ: "铁泉港",
  XSSZ: "沙洲港",
};
const portName = computed(() => PORT_NAMES[port.value] || port.value);

// 副通道/主通道 tab：支持从编辑器带 ?lane=second 返回时直驻副通道
const lane = ref(route.query.lane === "second" ? "second" : "main");
const carFlow = ref<any[]>([]);
const appoint = ref<any[]>([]);
const byTime = ref<any[]>([]);
const warn = ref<any>({ over24Hours: 0, over48Hours: 0, over72Hours: 0 });
const passTime = ref<any[]>([]);
const sceneCount = computed(() => {
  const row = carFlow.value.find((r) => r.port_code === port.value);
  return { in: row?.inbound || 0, out: row?.outbound || 0 };
});

// 数字孪生场景配置（副通道展示用）；模型点击按名称映射回业务热点明细
const twinScene = ref<any>(null);
function onTwinModelClick(model: any) {
  const hot = hotspots.find((h) => model.name.includes(h.name));
  if (hot) onZoneClick({ key: hot.key, name: hot.name });
}

async function load() {
  try {
    const [f, a, t, w, p]: any[] = await Promise.all([
      http.get("/stat/carFlow"),
      http.get("/stat/carFlowAppoint"),
      http.get("/stat/carFlowByTime"),
      http.get("/stat/portWarning", { params: { port: port.value } }),
      http.get("/stat/statPassTime"),
    ]);
    carFlow.value = f || [];
    appoint.value = a || [];
    byTime.value = t || [];
    warn.value = w || {};
    passTime.value = p || [];
  } catch (e) {
    /* ignore */
  }
  // 数字孪生场景配置单独取（按 updated_at 判变化，避免 30s 轮询反复重建 3D 场景）
  try {
    const s: any = await http.get("/twin-scene");
    if (s && s.updated_at !== twinScene.value?.updated_at) twinScene.value = s;
  } catch {
    /* ignore */
  }
}
usePolling(load, 30);

// ============ 六图 ============
const chartOne = computed(() => {
  const row = carFlow.value.find((r) => r.port_code === port.value);
  if (!row) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "item" },
    legend: {
      textStyle: { color: screenColors.text, fontSize: 11 },
      bottom: 0,
    },
    series: [
      {
        type: "pie",
        radius: ["46%", "68%"],
        center: ["50%", "44%"],
        label: { show: false },
        data: [
          {
            name: "入境",
            value: Number(row.inbound),
            itemStyle: { color: "#35c6ff" },
          },
          {
            name: "出境",
            value: Number(row.outbound),
            itemStyle: { color: "#ffd04b" },
          },
        ],
      },
    ],
  };
});

const chartTwo = computed(() => {
  const row = appoint.value.find((r) => r.code === port.value);
  if (!row) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 36, right: 10, top: 18, bottom: 22 },
    xAxis: {
      type: "category",
      data: ["预约车辆", "已通关"],
      axisLabel: { color: screenColors.text, fontSize: 11 },
      axisLine: { lineStyle: { color: screenColors.axis } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 10 },
    },
    series: [
      {
        type: "bar",
        barWidth: 30,
        data: [
          {
            value: Number(row.appoint),
            itemStyle: { color: "#35c6ff", borderRadius: [4, 4, 0, 0] },
          },
          {
            value: Number(row.passed),
            itemStyle: { color: "#52c41a", borderRadius: [4, 4, 0, 0] },
          },
        ],
        label: { show: true, position: "top", color: screenColors.text },
      },
    ],
  };
});

const chartThree = computed(() => {
  if (!byTime.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 34, right: 10, top: 14, bottom: 20 },
    xAxis: {
      type: "category",
      data: byTime.value.map((r) => r.hour),
      axisLabel: { color: screenColors.text, fontSize: 9 },
      axisLine: { lineStyle: { color: screenColors.axis } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 9 },
    },
    series: [
      {
        type: "line",
        smooth: true,
        showSymbol: false,
        data: byTime.value.map((r) => r.c),
        itemStyle: { color: "#35c6ff" },
        areaStyle: { color: "rgba(53,198,255,0.12)" },
      },
    ],
  };
});

const chartFour = computed(() => {
  if (!warn.value) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 34, right: 10, top: 14, bottom: 20 },
    xAxis: {
      type: "category",
      data: ["超24h", "超48h", "超72h"],
      axisLabel: { color: screenColors.text, fontSize: 10 },
      axisLine: { lineStyle: { color: screenColors.axis } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 9 },
    },
    series: [
      {
        type: "bar",
        barWidth: 22,
        data: [
          {
            value: warn.value.over24Hours,
            itemStyle: { color: "#faad14", borderRadius: [3, 3, 0, 0] },
          },
          {
            value: warn.value.over48Hours,
            itemStyle: { color: "#ff7b81", borderRadius: [3, 3, 0, 0] },
          },
          {
            value: warn.value.over72Hours,
            itemStyle: { color: "#e5484d", borderRadius: [3, 3, 0, 0] },
          },
        ],
      },
    ],
  };
});

const chartFive = computed(() => {
  if (!passTime.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 34, right: 10, top: 14, bottom: 20 },
    xAxis: {
      type: "category",
      data: passTime.value.map((r) => r.trade_type),
      axisLabel: { color: screenColors.text, fontSize: 10 },
      axisLine: { lineStyle: { color: screenColors.axis } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 9 },
    },
    series: [
      {
        type: "bar",
        barWidth: 24,
        data: passTime.value.map((r) => r.avg_total),
        itemStyle: { borderRadius: [3, 3, 0, 0], color: "#0088f0" },
        label: {
          show: true,
          position: "top",
          color: screenColors.text,
          fontSize: 10,
          formatter: "{c}分",
        },
      },
    ],
  };
});

const chartSix = computed(() => {
  const row = appoint.value.find((r) => r.code === port.value);
  if (!row) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "item" },
    legend: {
      textStyle: { color: screenColors.text, fontSize: 11 },
      bottom: 0,
    },
    series: [
      {
        type: "pie",
        radius: ["46%", "68%"],
        center: ["50%", "44%"],
        label: { show: false },
        data: [
          {
            name: "大贸",
            value: Number(row.big_trade),
            itemStyle: { color: "#35c6ff" },
          },
          {
            name: "互市",
            value: Number(row.mutual),
            itemStyle: { color: "#52c41a" },
          },
        ],
      },
    ],
  };
});

// ============ AI 分析 ============
const aiVisible = ref(false);
const aiText = ref("");
const aiTyping = ref(false);
const aiDone = ref(false);
const aiTextRef = ref<HTMLElement>();
let aiTimer: any = null;

const fullText = computed(() => {
  const row = appoint.value.find((r) => r.code === port.value);
  const cf = carFlow.value.find((r) => r.port_code === port.value);
  const appointN = row?.appoint ?? 0;
  const capacity = row?.capacity ?? 0;
  const ratio = capacity ? Math.round((appointN / capacity) * 100) : 0;
  return (
    `${portName.value}当前运行态势：今日已放行 ${cf?.total || 0} 辆（入境 ${cf?.inbound || 0}，出境 ${cf?.outbound || 0}），通关计划预约 ${appointN} 辆，占设计能力 ${capacity} 辆/日的 ${ratio}%。` +
    `预测未来2小时车流将${ratio > 85 ? "维持高位运行，建议启动错峰调度预案，向相关企业发送错峰报关提醒" : ratio > 55 ? "平稳增长，建议保持当前通道开启数量并关注二道卡通行效率" : "保持平稳，当前通道配置满足通行需求"}。` +
    `异常情况：近30天排队等待超24小时车辆 ${warn.value.over24Hours || 0} 辆，超48小时 ${warn.value.over48Hours || 0} 辆，建议对超时车辆企业开展定向催促提离。综合评估：${ratio > 85 ? "三级拥堵响应" : ratio > 55 ? "二级关注响应" : "常态运行"}。`
  );
});

function openAI() {
  aiVisible.value = true;
  regenAI();
}
function regenAI() {
  clearInterval(aiTimer);
  aiText.value = "";
  aiDone.value = false;
  aiTyping.value = true;
  let i = 0;
  aiTimer = setInterval(() => {
    aiText.value = fullText.value.slice(0, ++i);
    if (i >= fullText.value.length) {
      clearInterval(aiTimer);
      aiTyping.value = false;
      aiDone.value = true;
    }
  }, 24);
}
function speakAI() {
  try {
    const utter = new SpeechSynthesisUtterance(fullText.value);
    utter.lang = "zh-CN";
    speechSynthesis.cancel();
    speechSynthesis.speak(utter);
  } catch (e) {
    /* 浏览器不支持时静默 */
  }
}

// ============ 区域下钻 ============
const zoneDetailRef = ref<any>(null);
const zoneDetailCfg = ref<any>({});
const ZONE_CFG: Record<string, any> = {
  oneGate: {
    url: "/details/vehicle",
    title: "一道卡通行明细",
    name: "一道卡通行",
    formula: "统计当日经一道卡核放车辆明细",
  },
  twoGate: {
    url: "/details/vehicle",
    title: "二道卡放行明细",
    name: "二道卡放行",
    formula: "统计当日经二道卡放行车辆明细",
  },
  passArea: {
    url: "/details/passTime",
    title: "通行区车辆明细",
    name: "通行区车辆",
    formula: "通行区待检车辆环节时长明细",
  },
  verify: {
    url: "/details/averagePassTime",
    title: "查验区明细",
    name: "查验区车辆",
    formula: "命中查验车辆时长明细（近7天）",
  },
  yard: {
    url: "/details/portWarning",
    title: "堆场排队明细",
    name: "堆场排队",
    formula: "监管场站外排队等待异常车辆（近30天）",
  },
};
const hotspots = [
  { name: "副卡口", key: "oneGate", x: 18, y: 30 },
  { name: "临时查验棚", key: "verify", x: 50, y: 46 },
  { name: "入场闸口", key: "twoGate", x: 78, y: 32 },
  { name: "小型堆场", key: "yard", x: 48, y: 74 },
];

function onZoneClick(zone: any) {
  const cfg = ZONE_CFG[zone.key];
  if (!cfg) return;
  zoneDetailCfg.value = { ...cfg, columns: defaultCols };
  zoneDetailRef.value?.open();
}

const defaultCols = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
  { title: "口岸", dataIndex: "口岸", key: "口岸", width: 80 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间", width: 150 },
  { title: "通关分钟", dataIndex: "通关分钟", key: "通关分钟", width: 90 },
];

function openWarnDetail() {
  zoneDetailCfg.value = {
    url: "/details/portWarning",
    title: "口岸预警明细",
    name: "主口岸车辆异常情况",
    formula: "出境车辆排队等待超24/48/72小时的车辆数三档统计（近30天）",
    columns: [
      { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 110 },
      { title: "超时档(小时)", dataIndex: "超时档", key: "超时档", width: 100 },
      { title: "等待天数", dataIndex: "等待天数", key: "等待天数", width: 90 },
      { title: "放行时间", dataIndex: "放行时间", key: "放行时间" },
    ],
  };
  zoneDetailRef.value?.open();
}

// ============ 四调度弹窗（子组件 DispatchDialogs 承载） ============
const dispatchRef = ref<InstanceType<typeof DispatchDialogs> | null>(null);
const openTask = () => dispatchRef.value?.openTask();
const openSms = () => dispatchRef.value?.openSms();
const openVideo = () => dispatchRef.value?.openVideo();
const openLine = () => dispatchRef.value?.openLine();

// 当前口岸预约车辆数（一键通知文案）
const appointCount = computed(
  () => appoint.value.find((r) => r.code === port.value)?.appoint || 0,
);
</script>

<style scoped lang="scss">
.gw-body {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  .gw-tabs {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 14px;
    .gw-ai-btn {
      margin-left: auto;
    }
    :deep(.ant-radio-button-wrapper) {
      background: transparent;
      border-color: rgba(0, 136, 240, 0.4);
      color: #cfe9ff;
      &:before {
        background: transparent;
      }
      &.ant-radio-button-wrapper-checked {
        background: rgba(0, 136, 240, 0.35);
        border-color: #0088f0;
      }
    }
  }
  .gw-main {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 10px;
    .gw-col {
      width: 22%;
      display: flex;
      flex-direction: column;
      gap: 10px;
      .gw-cell {
        flex: 1;
        min-height: 0;
      }
      .gw-ai-cell {
        position: relative;
        .gw-ai-entry {
          position: absolute;
          right: 12px;
          bottom: 10px;
          color: #35c6ff;
          font-size: 12px;
          cursor: pointer;
          padding: 3px 10px;
          border: 1px solid rgba(53, 198, 255, 0.5);
          border-radius: 12px;
          background: rgba(0, 41, 79, 0.7);
          &:hover {
            background: rgba(0, 136, 240, 0.3);
          }
        }
      }
    }
    .gw-center {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
      .gw-scene {
        flex: 1;
        min-height: 0;
        position: relative;
        background: radial-gradient(
          900px 400px at 50% 30%,
          rgba(0, 60, 120, 0.3),
          transparent 70%
        );
        border: 1px solid rgba(0, 136, 240, 0.25);
        border-radius: 8px;
        overflow: hidden;
        &.panorama {
          display: flex;
        }
        .gw-view-switch {
          position: absolute;
          top: 8px;
          right: 10px;
          z-index: 5;
          display: flex;
          align-items: center;
          gap: 8px;
          .gw-glb-select {
            width: 150px;
          }
          .gw-weather-select {
            width: 100px;
          }
        }
        .gw-glb-wrap {
          position: absolute;
          inset: 0;
          // 模型全屏模式（SceneGLB 固定铺满视口）时隐藏通关计数，只留模型
          &:has(.sg-fs-on) .gw-glb-counter {
            opacity: 0;
            pointer-events: none;
          }
          .gw-glb-counter {
            position: absolute;
            left: 12px;
            bottom: 10px;
            font-size: 12px;
            color: rgba(207, 233, 255, 0.95);
            text-shadow:
              0 1px 4px rgba(4, 18, 32, 0.85),
              0 0 2px rgba(4, 18, 32, 0.9);
            b {
              color: #35c6ff;
              text-shadow: 0 1px 4px rgba(4, 18, 32, 0.85);
            }
          }
        }
      }
      .gw-footer {
        flex-shrink: 0;
        display: flex;
        justify-content: center;
        gap: 12px;
        padding: 8px 0;
        background: linear-gradient(
          90deg,
          transparent,
          rgba(0, 41, 79, 0.6),
          transparent
        );
        border-radius: 6px;
        :deep(.ant-btn) {
          background: rgba(0, 41, 79, 0.8);
          border-color: rgba(0, 136, 240, 0.5);
          color: #cfe9ff;
          &:hover {
            border-color: #35c6ff;
            color: #35c6ff;
          }
        }
      }
    }
  }
}
.tw-edit-btn {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 900;
  font-size: 12px;
  padding: 4px 12px;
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
}
.pano-map {
  position: relative;
  flex: 1;
  .pano-tip {
    position: absolute;
    top: 60px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 12px;
    color: rgba(207, 233, 255, 0.6);
  }
  .pano-title {
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    color: #cfe9ff;
    letter-spacing: 3px;    font-size: 15px;
  }
  .pano-ground {
    position: absolute;
    inset: 15% 6% 8%;
    background:
      repeating-linear-gradient(
        90deg,
        rgba(0, 136, 240, 0.12) 0 2px,
        transparent 2px 60px
      ),
      repeating-linear-gradient(
        0deg,
        rgba(0, 136, 240, 0.1) 0 2px,
        transparent 2px 60px
      ),
      rgba(0, 60, 120, 0.18);
    border: 1px solid rgba(53, 198, 255, 0.4);
    border-radius: 8px;
  }
  .pano-hotspot {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    z-index: 2;
    .ph-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #ffd04b;
      box-shadow: 0 0 0 4px rgba(255, 208, 75, 0.25);
      animation: phPulse 1.8s infinite;
    }
    .ph-label {
      color: #cfe9ff;
      font-size: 12px;
      background: rgba(0, 41, 79, 0.8);
      padding: 2px 8px;
      border-radius: 4px;
      white-space: nowrap;
    }
    &:hover .ph-dot {
      background: #35c6ff;
    }
  }
}
@keyframes phPulse {
  0%,
  100% {
    box-shadow: 0 0 0 4px rgba(255, 208, 75, 0.25);
  }
  50% {
    box-shadow: 0 0 0 9px rgba(255, 208, 75, 0.08);
  }
}
.ai-box {
  .ai-header {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    color: #16283c;
    margin-bottom: 12px;
    .ai-icon {
      color: #0088f0;
      font-size: 18px;
    }
  }
  .ai-text {
    min-height: 140px;
    line-height: 2;
    font-size: 14px;
    color: #333;
    background: #f5f8fc;
    border-radius: 6px;
    padding: 14px;
  }
  .ai-cursor {
    animation: blink 0.8s infinite;
    color: #0088f0;
  }
  .ai-actions {
    margin-top: 12px;
    display: flex;
    gap: 10px;
  }
}
@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}

// 摄像头实时画面弹窗（OSD 叠层：REC 闪烁 / 摄像头名 / 实时时间戳）
.cam-stage {
  position: relative;
  .cam-canvas {
    display: block;
    width: 100%;
    border-radius: 6px;
    background: #0d1f16;
  }
  .cam-osd {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    justify-content: space-between;
    padding: 8px 12px;
    font-size: 12px;
    color: #d8ffe8;
    font-family: Consolas, monospace;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
    .cam-rec {
      color: #ff5f5f;
      animation: cam-blink 1.2s infinite;
    }
  }
}
@keyframes cam-blink {
  50% {
    opacity: 0.25;
  }
}
</style>
