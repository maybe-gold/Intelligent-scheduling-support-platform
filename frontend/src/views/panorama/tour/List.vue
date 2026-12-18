<template>
  <ScreenLayout title="全景巡检" :show-select="false">
    <div class="pt-wrap">
      <!-- 全景查看器 -->
      <div class="pt-viewer">
        <PanoramaViewer
          ref="viewerRef"
          :scenes="SCENES"
          :current="current"
          @scene-changed="current = $event"
          @info="onInfo"
        />
        <!-- 场景信息条 -->
        <div class="pt-info">
          <span class="pt-dot"></span>
          当前场景：{{ currentScene.title }}
          <span class="pt-tip">拖动环视 · 滚轮缩放 · 点击 ➜ 热点切换场景</span>
        </div>
      </div>

      <!-- 右侧 场景列表 -->
      <div class="pt-scenes">
        <div class="pt-scene-title">监管场景</div>
        <div
          v-for="s in SCENES"
          :key="s.key"
          class="scene-card"
          :class="{ active: s.key === current }"
          @click="switchTo(s.key)"
        >
          <span class="sc-icon">➜</span>
          <div class="sc-body">
            <div class="sc-name">{{ s.title }}</div>
            <div class="sc-desc">{{ s.desc }}</div>
          </div>
        </div>
        <div class="pt-note">热点说明：➜ 场景切换点 · 感叹号为信息点</div>
      </div>

      <!-- 信息点提示 -->
      <a-modal
        :open="!!infoText"
        :title="infoTitle"
        :footer="null"
        width="420px"
        @cancel="infoText = ''"
      >
        <p class="pt-modal-text">{{ infoText }}</p>
      </a-modal>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanoramaViewer, { type PanoScene } from "@/components/panorama/PanoramaViewer.vue";

// 全景场景（图片存于 public/pano/，CC0 来源 Poly Haven）
const SCENES: (PanoScene & { desc: string })[] = [
  {
    key: "airfield",
    title: "货物集散场站",
    desc: "运输起点 · 集散堆场",
    url: "/pano/pano-airfield.jpg",
    hlookat: 60,
    hotspots: [
      { key: "go_road", kind: "scene", label: "前往运输公路", target: "road", yaw: 60, pitch: -5 },
      { key: "info_yard", kind: "info", label: "堆场信息", yaw: -80, pitch: -2 }
    ]
  },
  {
    key: "road",
    title: "在途·傍晚公路",
    desc: "G8511 在途运输段",
    url: "/pano/pano-road.jpg",
    hlookat: 150,
    hotspots: [
      { key: "go_dirt", kind: "scene", label: "转入山路运输", target: "dirt", yaw: 150, pitch: -4 },
      { key: "info_speed", kind: "info", label: "在途测速点", yaw: -60, pitch: 8 }
    ]
  },
  {
    key: "dirt",
    title: "山路运输段",
    desc: "山区路段 · 弯道监控",
    url: "/pano/pano-dirt.jpg",
    hlookat: -120,
    hotspots: [
      { key: "go_pier", kind: "scene", label: "抵达口岸前沿", target: "pier", yaw: -120, pitch: -3 },
      { key: "info_check", kind: "info", label: "中途检查站", yaw: 90, pitch: 5 }
    ]
  },
  {
    key: "pier",
    title: "口岸前沿·码头",
    desc: "通关终点 · 联检前沿",
    url: "/pano/pano-pier.jpg",
    hlookat: 30,
    hotspots: [
      { key: "info_gate", kind: "info", label: "联检通道信息", yaw: 30, pitch: 0 },
      { key: "info_queue", kind: "info", label: "待检车辆队列", yaw: -45, pitch: -4 }
    ]
  }
];

const current = ref(SCENES[0].key);
const currentScene = computed(() => SCENES.find((s) => s.key === current.value) || SCENES[0]);

const viewerRef = ref<InstanceType<typeof PanoramaViewer> | null>(null);
const infoTitle = ref("");
const infoText = ref("");

function switchTo(key: string) {
  if (key === current.value) return;
  current.value = key;
  viewerRef.value?.lookAt(SCENES.find((s) => s.key === key)?.hlookat || 0);
}

function onInfo(label: string) {
  const sc = SCENES.find((s) => s.key === current.value);
  infoTitle.value = `${sc?.title || ""} · ${label}`;
  infoText.value = INFO_TEXTS[label] || "该信息点用于演示全景热点交互，未绑定业务数据。";
}

const INFO_TEXTS: Record<string, string> = {
  堆场信息: "监管场站堆场实时容量 68%，当前在库货物 42 票，预计 2 小时后开始装车作业。",
  在途测速点: "该路段限速 80km/h，今日在途车辆平均通行速度 72km/h，无超速记录。",
  中途检查站: "中途检查站 24 小时值守，今日已查验在途车辆 36 车次，全部核验通过。",
  联检通道信息: "联检通道共 4 条，当前开放 3 条，平均通关时间 22 分钟。",
  待检车辆队列: "当前待检车辆 12 台，预计等待 18 分钟，可通过预约系统错峰通关。"
};
</script>

<style scoped lang="scss">
.pt-wrap {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 260px;
  gap: 12px;
  min-height: 0;
}
.pt-viewer {
  position: relative;
  min-height: 0;
  :deep(.pano-viewer) {
    border-radius: 6px;
  }
  .pt-info {
    position: absolute;
    left: 14px;
    bottom: 12px;
    z-index: 7;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 14px;
    font-size: 12px;
    color: #d5f2ff;
    background: rgba(6, 42, 71, 0.85);
    border: 1px solid rgba(0, 136, 240, 0.5);
    .pt-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #52c41a;
      box-shadow: 0 0 6px rgba(82, 196, 26, 0.9);
    }
    .pt-tip {
      color: rgba(159, 212, 255, 0.5);
      margin-left: 4px;
    }
  }
}
.pt-scenes {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  padding: 14px;
  overflow-y: auto;
  .pt-scene-title {
    font-size: 13px;
    color: #00599c;
    letter-spacing: 1px;
    margin-bottom: 12px;
  }
  .scene-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    margin-bottom: 8px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.15s;
    .sc-icon {
      width: 26px;
      height: 26px;
      flex-shrink: 0;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      color: #00599c;
      background: #f0f7ff;
      border: 1px solid #91caff;
    }
    .sc-name {
      font-size: 13px;
      color: #333;
    }
    .sc-desc {
      font-size: 11px;
      color: #999;
      margin-top: 2px;
    }
    &:hover {
      border-color: #1890ff;
      background: #f0f7ff;
    }
    &.active {
      border-color: #00599c;
      background: #f0f7ff;
      border-left: 3px solid #00599c;
      .sc-name {
        color: #00599c;
        font-weight: 600;
      }
    }
  }
  .pt-note {
    margin-top: 10px;
    font-size: 11px;
    line-height: 1.6;
    color: #bbb;
  }
}
.pt-modal-text {
  font-size: 13px;
  line-height: 1.8;
  color: #333;
}
</style>
