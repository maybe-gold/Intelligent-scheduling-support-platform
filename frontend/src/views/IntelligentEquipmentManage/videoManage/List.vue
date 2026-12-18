<template>
  <div class="video-page">
    <!-- 左：口岸→摄像头树 -->
    <div class="video-left">
      <a-input-search v-model:value="filter" placeholder="搜索摄像头" allow-clear class="v-search" />
      <a-tree
        v-model:expandedKeys="expandedKeys"
        :tree-data="treeData"
        :field-names="{ children: 'children', title: 'title', key: 'key' }"
        :filter-tree-node="filterNode"
        default-expand-all
        @select="onSelect"
      />
    </div>
    <!-- 右：视频墙 -->
    <div class="video-right">
      <div class="v-toolbar">
        <a-radio-group v-model:value="layout" size="small" button-style="solid">
          <a-radio-button :value="1">单画面</a-radio-button>
          <a-radio-button :value="4">四画面</a-radio-button>
          <a-radio-button :value="9">九画面</a-radio-button>
        </a-radio-group>
        <span class="v-tip">点击口岸自动切换该口岸画面 · 点击摄像头加入画面 · 演示环境为模拟视频流</span>
      </div>
      <div class="v-grid" :class="`grid-${layout}`">
        <div v-for="(_, i) in layout" :key="i" class="v-cell" @click="activeCell = i">
          <template v-if="cells[i]">
            <CameraSim :name="cells[i].title" :seed="cells[i].cameraId" class="v-cam" />
            <div class="v-cell-name">
              {{ cells[i].title }}
              <close-outlined class="v-close" @click.stop="cells[i] = null" />
            </div>
          </template>
          <div v-else class="v-empty">
            <video-camera-outlined />
            <span>空闲画面</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CloseOutlined, VideoCameraOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { onMounted, ref } from "vue";
import CameraSim from "@/components/screen/CameraSim.vue";
import http from "@/utils/http";

const filter = ref("");
const treeData = ref<any[]>([]);
const expandedKeys = ref<string[]>([]);
const layout = ref(4);
const cells = ref<any[]>(Array(9).fill(null));
const activeCell = ref(0);

const filterNode = (node: any) => {
  if (!filter.value) return true;
  return node.title?.includes(filter.value);
};

async function loadTree() {
  treeData.value = (await http.get("/camera/tree")) as any;
}

/** 用指定口岸下的已拉流摄像头填充画面（按当前布局取前 N 路） */
function applyPortStreams(port: any) {
  const cams = (port.children || []).filter((c: any) => c.pull_status);
  if (!cams.length) {
    message.warning("该口岸下暂无已拉流的摄像头");
  }
  const next: any[] = Array(9).fill(null);
  cams.slice(0, layout.value).forEach((c: any, i: number) => {
    next[i] = { cameraId: c.cameraId, title: c.title };
  });
  cells.value = next;
  const empty = next.findIndex((c) => !c);
  if (empty >= 0) activeCell.value = Math.min(empty, layout.value - 1);
}

/** 按左侧列表顺序收集已接入（拉流中）的摄像头 */
function collectOnline(): any[] {
  const out: any[] = [];
  for (const port of treeData.value) {
    for (const cam of port.children || []) {
      if (cam.pull_status) out.push({ cameraId: cam.cameraId, title: cam.title });
    }
  }
  return out;
}

function onSelect(_keys: any[], info: any) {
  const node = info.node;
  // 口岸节点：右侧自动切换为该口岸下的视频流
  if (!node.isLeaf) {
    applyPortStreams(node);
    return;
  }
  if (!node.pull_status) {
    message.warning("该摄像头未拉流，请先在「视频监控管理」中开启");
    return;
  }
  cells.value[activeCell.value] = {
    cameraId: node.cameraId,
    title: node.title
  };
  message.success(`已加入画面 ${activeCell.value + 1}`);
  // 自动跳到下一个空闲画面
  const next = cells.value.findIndex((c) => !c);
  if (next >= 0) activeCell.value = next;
}

onMounted(async () => {
  await loadTree();
  // 默认渲染左侧列表前两个已接入的视频流
  collectOnline()
    .slice(0, 2)
    .forEach((c, i) => {
      cells.value[i] = c;
    });
  const empty = cells.value.findIndex((c) => !c);
  if (empty >= 0) activeCell.value = empty;
});
</script>

<style scoped lang="scss">
.video-page {
  display: flex;
  gap: 12px;
  height: calc(100vh - 120px);
  .video-left {
    width: 280px;
    background: #fff;
    border-radius: 6px;
    padding: 12px;
    overflow-y: auto;
    .v-search { margin-bottom: 8px; }
  }
  .video-right {
    flex: 1;
    background: #16283c;
    border-radius: 6px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    .v-toolbar {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 10px;
      .v-tip { color: rgba(255,255,255,0.45); font-size: 12px; }
    }
    .v-grid {
      flex: 1;
      display: grid;
      gap: 8px;
      min-height: 0;
      &.grid-1 { grid-template-columns: 1fr; grid-template-rows: 1fr; }
      &.grid-4 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
      &.grid-9 { grid-template-columns: 1fr 1fr 1fr; grid-template-rows: 1fr 1fr 1fr; }
    }
    .v-cell {
      position: relative;
      background: #091f29;
      border: 1px solid rgba(0, 136, 240, 0.25);
      border-radius: 4px;
      overflow: hidden;
      cursor: pointer;
      &:hover { border-color: rgba(0, 136, 240, 0.7); }
      .v-cam { position: absolute; inset: 0; }
      .v-cell-name {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        padding: 4px 8px;
        font-size: 12px;
        color: #fff;
        background: linear-gradient(180deg, rgba(0,0,0,0.6), transparent);
        display: flex;
        justify-content: space-between;
        .v-close { cursor: pointer; &:hover { color: #e5484d; } }
      }
      .v-empty {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        color: rgba(255, 255, 255, 0.25);
        font-size: 12px;
        :deep(.anticon) { font-size: 28px; }
      }
    }
  }
}
</style>
