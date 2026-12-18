<template>
  <PanelBox
    title="公路口岸通关时效监控"
    :show-more="true"
    more-text="明细"
    @more="showDetail"
  >
    <div class="pt-box">
      <div v-for="row in rows" :key="row.trade_type" class="pt-item">
        <div class="pt-left">
          <div class="pt-name">
            {{ row.trade_type === "大贸" ? "一般贸易车辆" : "边民互市车辆" }}
          </div>
          <div class="pt-count">
            <CountUp :end="row.cnt" /><span class="unit">辆</span>
          </div>
          <div class="pt-avg">
            平均通关 <b>{{ dash(row.avg_total) }}</b> 分钟
          </div>
        </div>
        <div class="pt-steps">
          <span>申报→一道卡 {{ dash(row.avg_declare_to_gate1) }}分</span>
          <span>一道→二道卡 {{ dash(row.avg_gate1_to_gate2) }}分</span>
          <span>场站 {{ dash(row.avg_yard) }}分</span>
        </div>
      </div>
      <a-empty
        v-if="!rows.length"
        :image="simpleImg"
        :description="t('common.noPassData')"
        class="pt-empty"
      />
    </div>
    <IndicatorModal
      ref="detailRef"
      title="通关时效明细"
      detail-url="/details/passTime"
      metric-name="通关时效监控"
      formula="按车辆类型统计申报→一道卡→二道卡→场站→放行各环节平均时长"
      :columns="detailColumns"
    />
  </PanelBox>
</template>

<script setup lang="ts">
import { Empty } from "ant-design-vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import { dash } from "@/utils/format";
import CountUp from "@/components/common/CountUpWrapper.vue";
import PanelBox from "./PanelBox.vue";
import IndicatorModal from "@/components/common/IndicatorModal.vue";

const simpleImg = Empty.PRESENTED_IMAGE_SIMPLE;
const { t } = useI18n();
const rows = ref<any[]>([]);
const detailRef = ref<any>(null);

async function load() {
  try {
    rows.value = (await http.get("/stat/statPassTime")) as any;
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

const detailColumns = [
  { title: "车牌号", dataIndex: "车牌号", key: "车牌号", width: 100 },
  { title: "贸易类型", dataIndex: "贸易类型", key: "贸易类型", width: 90 },
  {
    title: "申报→一道卡(分)",
    dataIndex: "申报到一道卡",
    key: "申报到一道卡",
    width: 120,
  },
  {
    title: "一道→二道卡(分)",
    dataIndex: "一道到二道卡",
    key: "一道到二道卡",
    width: 130,
  },
  { title: "场站时长(分)", dataIndex: "场站时长", key: "场站时长", width: 110 },
  { title: "总时长(分)", dataIndex: "总时长", key: "总时长", width: 100 },
  { title: "放行时间", dataIndex: "放行时间", key: "放行时间", width: 150 },
];

function showDetail() {
  detailRef.value?.open();
}
</script>

<style scoped lang="scss">
// 矮屏兜底：面板体允许滚动（PanelBox 默认 hidden，这里仅本模块放开）
:deep(.pb-body) {
  overflow-y: auto;
}
.pt-box {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  // 两卡片均分面板高度；卡片内左右布局：左 = 车名/数量/均时，右 = 环节竖排
  .pt-item {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    background: linear-gradient(90deg, rgba(0, 136, 240, 0.15), transparent);
    border: 1px solid rgba(0, 136, 240, 0.25);
    border-radius: 6px;
    padding: 6px 12px;
    .pt-left {
      flex: 1;
      min-width: 0;
    }
    .pt-name {
      color: rgba(207, 233, 255, 0.7);
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pt-count {
      color: #35c6ff;
      // 大数字随视口高度收缩，矮屏不再撑破卡片
      font-size: clamp(18px, 3.4vh, 26px);
      line-height: 1.15;
      font-weight: 700;
      font-family: Consolas, monospace;
      margin: 2px 0;
      white-space: nowrap;
      .unit {
        font-size: 12px;
        color: rgba(207, 233, 255, 0.5);
        margin-left: 4px;
        font-weight: 400;
      }
    }
    .pt-avg {
      font-size: 12px;
      color: rgba(207, 233, 255, 0.8);
      white-space: nowrap;
      b {
        color: #ffd04b;
      }
    }
    .pt-steps {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
      color: rgba(207, 233, 255, 0.45);
      padding-left: 12px;
      border-left: 1px dashed rgba(0, 136, 240, 0.35);
      span {
        white-space: nowrap;
        b {
          color: rgba(207, 233, 255, 0.75);
          font-family: Consolas, monospace;
        }
      }
    }
  }
  .pt-empty {
    margin-top: 40px;
  }
}

// 矮屏（笔记本 768p 等）：压缩字号与间距；左右布局下环节行足够放，不再隐藏
@media (max-height: 860px) {
  .pt-box .pt-item {
    padding: 4px 10px;
    gap: 10px;
    .pt-count {
      font-size: clamp(15px, 2.6vh, 20px);
      margin: 1px 0;
      .unit {
        font-size: 11px;
      }
    }
    .pt-avg {
      font-size: 11px;
    }
    .pt-steps {
      font-size: 10px;
      gap: 2px;
      padding-left: 10px;
    }
  }
}
</style>
