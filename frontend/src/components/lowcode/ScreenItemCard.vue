<template>
  <div class="screen-item-card">
    <div class="sic-head">
      <span class="sic-dot"></span>
      <span class="sic-title">{{ title }}</span>
      <span v-if="interactive" class="sic-del" title="删除" @mousedown.stop @click.stop="$emit('remove')">
        <close-outlined />
      </span>
    </div>
    <div class="sic-body">
      <div v-if="item.type === 'text'" class="sb-text">{{ item.content }}</div>
      <div v-else-if="item.type === 'richtext'" class="sb-richtext" v-html="item.content"></div>
      <img v-else-if="['image', 'crop'].includes(item.type) && item.content" class="sb-img" :src="item.content" />
      <div v-else-if="['image', 'crop'].includes(item.type)" class="sb-placeholder">
        <picture-outlined />
        <span>{{ item.type === "crop" ? "待裁剪图片" : "待上传图片" }}</span>
      </div>
      <WidgetChart v-else-if="item.type === 'chart'" :type="item.chartType || 'bar'" :source="item.source" :metric="item.metric" />
      <CameraSim v-else-if="item.type === 'video'" :seed="item.seed" name="在途监控" />
      <WidgetClock v-else-if="item.type === 'clock'" />
    </div>
  </div>
</template>

<script setup lang="ts">
// 大屏部件统一卡片外壳：标题栏 + 内容区，设计器与渲染端共用，保证“设计即所见”
import { computed } from "vue";
import { CloseOutlined, PictureOutlined } from "@ant-design/icons-vue";
import WidgetChart from "./WidgetChart.vue";
import WidgetClock from "./WidgetClock.vue";
import CameraSim from "@/components/screen/CameraSim.vue";

const props = defineProps<{
  item: {
    type: string;
    content?: string;
    chartType?: string;
    seed?: number;
    source?: string;
    metric?: string;
  };
  interactive?: boolean;
}>();

defineEmits<{ (e: "remove"): void }>();

const TYPE_TITLES: Record<string, string> = {
  text: "文本",
  richtext: "富文本",
  image: "图片",
  crop: "图片卡片",
  chart: "图表",
  video: "视频监控",
  clock: "时钟"
};

const title = computed(() => {
  const t = props.item.type;
  if (t === "chart") {
    const names: Record<string, string> = {
      bar: "柱状图", line: "折线图", pie: "饼图", scatter: "散点图", radar: "雷达图",
      gauge: "仪表盘", funnel: "漏斗图", candlestick: "K线图", heatmap: "热力图",
      sankey: "桑基图", gantt: "甘特图"
    };
    return names[props.item.chartType || "bar"] || "图表";
  }
  return TYPE_TITLES[t] || t;
});

void props.interactive;
</script>

<script lang="ts">
export default { inheritAttrs: false };
</script>

<style scoped lang="scss">
.screen-item-card {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(160deg, rgba(10, 52, 92, 0.92), rgba(6, 32, 56, 0.95));
  border-radius: 4px;
  overflow: hidden;
  .sic-head {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: linear-gradient(90deg, rgba(0, 136, 240, 0.35), transparent);
    border-bottom: 1px solid rgba(53, 198, 255, 0.3);
    .sic-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #35c6ff;
      box-shadow: 0 0 6px rgba(53, 198, 255, 0.9);
    }
    .sic-title {
      flex: 1;
      font-size: 11px;
      color: rgba(207, 233, 255, 0.9);
      letter-spacing: 1px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sic-del {
      cursor: pointer;
      color: rgba(255, 160, 160, 0.9);
      font-size: 10px;
      &:hover {
        color: #e5484d;
      }
    }
  }
  .sic-body {
    flex: 1;
    min-height: 0;
    padding: 6px;
    overflow: hidden;
    .sb-text {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      font-size: 15px;
      color: rgba(220, 240, 255, 0.95);
      overflow: hidden;
    }
    .sb-richtext {
      width: 100%;
      height: 100%;
      font-size: 13px;
      color: rgba(220, 240, 255, 0.9);
      overflow: hidden;
      :deep(h1), :deep(h2), :deep(h3) {
        color: #35c6ff;
        margin: 0 0 6px;
      }
      :deep(p) {
        margin: 0 0 4px;
      }
    }
    .sb-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border-radius: 3px;
    }
    .sb-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 12px;
      color: rgba(159, 212, 255, 0.5);
    }
  }
}
</style>
