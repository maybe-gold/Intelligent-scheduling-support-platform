<template>
  <div class="demo-guide">
    <!-- 引导面板 -->
    <transition name="dg-fade">
      <div v-if="open" class="dg-panel">
        <div class="dg-head">
          <span class="dg-title">演示导览</span>
          <span class="dg-sub">按动线点击直达 · 建议演示 8 分钟</span>
          <close-outlined class="dg-close" @click="open = false" />
        </div>
        <div class="dg-body">
          <div v-for="g in groups" :key="g.name" class="dg-group">
            <div class="dg-group-name">{{ g.name }}</div>
            <div
              v-for="s in g.steps"
              :key="s.path"
              class="dg-step"
              @click="go(s)"
            >
              <span class="dg-idx">{{ s.idx }}</span>
              <span class="dg-name">{{ s.name }}</span>
              <span class="dg-point">{{ s.point }}</span>
            </div>
          </div>
        </div>
        <div class="dg-foot">
          RBAC 对比：退出后用 sched01（调度员）/ view01（观察员）登录，菜单不同
        </div>
      </div>
    </transition>
    <!-- 悬浮按钮 -->
    <!-- <div class="dg-fab" :class="{ active: open }" @click="open = !open">
      <compass-outlined class="dg-fab-icon" />
      <span>演示导览</span>
    </div> -->
  </div>
</template>

<script setup lang="ts">
// 演示导览浮层：按推荐动线列出亮点页，一键直达（仅首页大屏挂载）
import { CloseOutlined } from "@ant-design/icons-vue";
import { ref } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();
const open = ref(false);

const groups = [
  {
    name: "核心大屏",
    steps: [
      {
        idx: 1,
        name: "国门大屏",
        point: "SVG 2.5D + AI 分析 + 四类调度闭环",
        path: "/voucher/gateway",
      },
      {
        idx: 2,
        name: "预警分析",
        point: "四模式切换 + 环节流程图",
        path: "/voucher/earlyWarning",
      },
      {
        idx: 3,
        name: "拥堵预警调度",
        point: "口岸预报 + 调度策略下发",
        path: "/voucher/dispatch",
      },
      {
        idx: 4,
        name: "通关环节分析",
        point: "智慧/传统模式全链路对比",
        path: "/voucher/runSchedule",
      },
      {
        idx: 5,
        name: "全区运行情况",
        point: "分时段车流热力矩阵",
        path: "/voucher/analyse",
      },
    ],
  },
  {
    name: "数据分析",
    steps: [
      {
        idx: 6,
        name: "货运高峰趋势",
        point: "ECharts 6 图组联动",
        path: "/dispatchCenter/trend/freight",
      },
      {
        idx: 7,
        name: "商品淡旺季",
        point: "季度 Top10 排名动画",
        path: "/dispatchCenter/trend/products",
      },
    ],
  },
  {
    name: "调度指挥",
    steps: [
      {
        idx: 8,
        name: "视频监控",
        point: "Canvas 程序化模拟视频流",
        path: "/IntelligentEquipmentManage/videoManage",
      },
      {
        idx: 9,
        name: "调度指挥会议",
        point: "模拟视频会议（宫格/波形/聊天）",
        path: "/dispatchManage/dispatchCommand",
      },
      {
        idx: 10,
        name: "设备看板",
        point: "地图下钻 + 设备状态总览",
        path: "/dispatchManage/equipmentSignage",
      },
    ],
  },
  {
    name: "业务闭环",
    steps: [
      {
        idx: 11,
        name: "监测预警配置",
        point: "指标规则编辑器 + 试运行",
        path: "/warningCenter/warningSetting",
      },
      {
        idx: 12,
        name: "排班计划 → 审核",
        point: "日历批量排班 → 提审 → 审核流",
        path: "/arrangeManage/schedulingManage",
      },
      {
        idx: 13,
        name: "用户管理",
        point: "RBAC + 按钮级权限点",
        path: "/systemManage/userList",
      },
    ],
  },
];

function go(s: { path: string }) {
  open.value = false;
  router.push(s.path);
}
</script>

<style scoped lang="scss">
.demo-guide {
  .dg-fab {
    position: fixed;
    right: 18px;
    bottom: 24px;
    z-index: 3000;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px 16px;
    border-radius: 18px;
    cursor: pointer;
    font-size: 13px;
    color: #9fd4ff;
    background: rgba(6, 42, 71, 0.82);
    border: 1px solid rgba(0, 136, 240, 0.45);
    box-shadow: 0 4px 18px rgba(0, 20, 40, 0.5);
    backdrop-filter: blur(6px);
    transition: all 0.25s;
    &:hover,
    &.active {
      color: #fff;
      background: rgba(0, 90, 160, 0.9);
      border-color: rgba(53, 198, 255, 0.7);
    }
    .dg-fab-icon {
      font-size: 15px;
    }
  }
  .dg-panel {
    position: fixed;
    right: 18px;
    bottom: 74px;
    z-index: 3000;
    width: 360px;
    max-height: min(72vh, 640px);
    display: flex;
    flex-direction: column;
    border-radius: 10px;
    overflow: hidden;
    background: linear-gradient(
      165deg,
      rgba(7, 34, 58, 0.96),
      rgba(5, 24, 42, 0.96)
    );
    border: 1px solid rgba(0, 136, 240, 0.4);
    box-shadow: 0 14px 44px rgba(0, 10, 25, 0.65);
    backdrop-filter: blur(8px);
    .dg-head {
      display: flex;
      align-items: baseline;
      gap: 8px;
      padding: 12px 14px;
      border-bottom: 1px solid rgba(0, 136, 240, 0.25);
      background: linear-gradient(90deg, rgba(0, 90, 160, 0.35), transparent);
      .dg-title {
        font-size: 15px;
        font-weight: 600;
        color: #fff;
        letter-spacing: 1px;
      }
      .dg-sub {
        flex: 1;
        font-size: 11px;
        color: rgba(159, 212, 255, 0.55);
      }
      .dg-close {
        cursor: pointer;
        color: rgba(159, 212, 255, 0.6);
        font-size: 12px;
        &:hover {
          color: #fff;
        }
      }
    }
    .dg-body {
      flex: 1;
      overflow-y: auto;
      padding: 6px 8px 10px;
      &::-webkit-scrollbar {
        width: 4px;
      }
      &::-webkit-scrollbar-thumb {
        background: rgba(0, 136, 240, 0.35);
        border-radius: 2px;
      }
      .dg-group-name {
        margin: 10px 6px 4px;
        font-size: 11px;
        letter-spacing: 2px;
        color: #35c6ff;
        &::before {
          content: "▸ ";
        }
      }
      .dg-step {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 8px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 0.15s;
        &:hover {
          background: rgba(0, 136, 240, 0.16);
          .dg-name {
            color: #fff;
          }
        }
        .dg-idx {
          width: 18px;
          height: 18px;
          flex-shrink: 0;
          border-radius: 50%;
          font-size: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #9fd4ff;
          background: rgba(0, 136, 240, 0.2);
          border: 1px solid rgba(0, 136, 240, 0.45);
        }
        .dg-name {
          font-size: 13px;
          color: rgba(220, 240, 255, 0.92);
          white-space: nowrap;
        }
        .dg-point {
          flex: 1;
          min-width: 0;
          font-size: 11px;
          color: rgba(159, 212, 255, 0.5);
          text-align: right;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    }
    .dg-foot {
      padding: 9px 14px;
      font-size: 11px;
      line-height: 1.5;
      color: rgba(159, 212, 255, 0.55);
      border-top: 1px dashed rgba(0, 136, 240, 0.25);
      background: rgba(4, 18, 32, 0.6);
    }
  }
}
.dg-fade-enter-active,
.dg-fade-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.dg-fade-enter-from,
.dg-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
