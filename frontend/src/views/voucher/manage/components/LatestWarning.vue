<template>
  <PanelBox title="最新预警信息" :show-more="true" more-text="更多" @more="goMore">
    <div class="lw-box" v-if="rows.length">
      <vue3-seamless-scroll :list="rows" :step="0.4" hover class="lw-scroll">
        <div v-for="row in rows" :key="row.id" class="lw-item">
          <div class="lw-icon" :class="row.warn_level === 'RED' ? 'red' : 'yellow'">
            <bell-outlined />
          </div>
          <div class="lw-body">
            <div class="lw-title">{{ row.title }}</div>
            <div class="lw-meta">{{ row.port_name || "全省" }} · {{ row.warn_time }}</div>
          </div>
          <a-tag :color="row.warn_level === 'RED' ? 'red' : 'orange'" class="lw-tag">
            {{ row.warn_level === "RED" ? "一级" : "二级" }}
          </a-tag>
        </div>
      </vue3-seamless-scroll>
    </div>
    <a-empty v-else :image="simpleImg" :description="t('common.noWarning')" class="lw-empty" />
  </PanelBox>
</template>

<script setup lang="ts">
import { BellOutlined } from "@ant-design/icons-vue";
import { Empty } from "ant-design-vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import PanelBox from "./PanelBox.vue";

const router = useRouter();
const { t } = useI18n();
const simpleImg = Empty.PRESENTED_IMAGE_SIMPLE;
const rows = ref<any[]>([]);

async function load() {
  try {
    rows.value = (await http.get("/stat/warningStat")) as any;
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

function goMore() {
  router.push("/warningCenter/warningSetting");
}
</script>

<style scoped lang="scss">
.lw-box {
  height: 100%;
  overflow: hidden;
  .lw-scroll {
    height: 100%;
    overflow: hidden;
  }
  .lw-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 4px;
    border-bottom: 1px dashed rgba(0, 136, 240, 0.15);
    .lw-icon {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      flex-shrink: 0;
      &.red {
        background: rgba(229, 72, 77, 0.18);
        color: #ff7b81;
        border: 1px solid rgba(229, 72, 77, 0.5);
      }
      &.yellow {
        background: rgba(250, 173, 20, 0.15);
        color: #ffd04b;
        border: 1px solid rgba(250, 173, 20, 0.45);
      }
    }
    .lw-body {
      flex: 1;
      min-width: 0;
      .lw-title {
        color: rgba(207, 233, 255, 0.9);
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .lw-meta {
        color: rgba(207, 233, 255, 0.4);
        font-size: 11px;
        margin-top: 1px;
      }
    }
    .lw-tag {
      flex-shrink: 0;
      font-size: 10px;
      line-height: 16px;
      padding: 0 4px;
    }
  }
}
.lw-empty { margin-top: 60px; }
</style>
