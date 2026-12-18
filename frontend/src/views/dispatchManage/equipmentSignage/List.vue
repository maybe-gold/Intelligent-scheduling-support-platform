<template>
  <ScreenLayout title="设备看板">
    <!-- <div class="es-page"> -->
    <div class="es-board">
      <!-- 左：3D 地图模块（可全屏） -->
      <div class="es-map" :class="{ 'es-map-fs': mapFs }">
        <PanelBox
          title="全省设备分布（拖动旋转视角 · 点击标点查看明细）"
          :show-more="true"
          :more-text="mapFs ? '退出全屏' : '全屏'"
          @more="toggleMapFs"
        >
          <Yunnan3DMap :stats="portMap" @select="onPortSelect" />
        </PanelBox>
      </div>
      <!-- 右：状态饼图 + 设备明细 -->
      <div class="es-side">
        <PanelBox
          :title="selectedPort ? `${selectedPort} 设备状态` : '设备状态总览'"
        >
          <Chart :option="sideOption" v-if="sideOption" />
        </PanelBox>
        <PanelBox
          :title="selectedPort ? `${selectedPort} 设备明细` : '设备明细'"
        >
          <a-table
            :columns="columns"
            :data-source="detailRows"
            size="small"
            :pagination="{ ...pag, size: 'small' }"
            :scroll="{ y: 360 }"
            @change="onPage"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'status'">
                <a-tag
                  :color="
                    {
                      RUNNING: 'green',
                      IDLE: 'blue',
                      FAULT: 'red',
                      OFF: 'default',
                    }[record.status]
                  "
                >
                  {{
                    dash(
                      {
                        RUNNING: "运行",
                        IDLE: "待机",
                        FAULT: "故障",
                        OFF: "停机",
                      }[record.status],
                    )
                  }}
                </a-tag>
              </template>
            </template>
          </a-table>
        </PanelBox>
      </div>
    </div>

    <!-- 视频监控：默认显示前 2 路接入摄像头；点击父级口岸显示该口岸全部 -->
    <!-- <div class="es-video">
        <PanelBox title="视频监控">
          <div class="esv-ports">
            <span class="esv-label">父级口岸：</span>
            <a-radio-group
              v-model:value="videoPort"
              size="small"
              button-style="solid"
              class="esv-port-group"
            >
              <a-radio-button value="">全部口岸</a-radio-button>
              <a-radio-button
                v-for="p in portOptions"
                :key="p.code"
                :value="p.code"
              >
                {{ p.name }}
              </a-radio-button>
            </a-radio-group>
          </div>
          <div class="esv-grid" v-if="shownCameras.length">
            <div v-for="cam in shownCameras" :key="cam.id" class="esv-cell">
              <CameraSim :name="cam.name" :seed="cam.id" />
              <span class="esv-name">{{ cam.name }}</span>
            </div>
          </div>
          <div v-else class="esv-empty">该口岸暂无接入摄像头</div>
        </PanelBox>
      </div> -->
    <!-- </div> -->
  </ScreenLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import { dash } from "@/utils/format";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import Chart from "@/components/chart/Chart.vue";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import Yunnan3DMap from "@/components/map/Yunnan3DMap.vue";

const selectedPort = ref<string>("");
const byOrg = ref<any[]>([]);
const counts = ref<any>({});
const detailRows = ref<any[]>([]);
const pag = { current: 1, pageSize: 8, total: 0 };

// 3D 地图模块全屏切换
const mapFs = ref(false);
function toggleMapFs() {
  mapFs.value = !mapFs.value;
}

async function load() {
  try {
    const [o, c]: any[] = await Promise.all([
      http.get("/deviceStat/countByOrg"),
      http.get("/deviceStat/count"),
    ]);
    byOrg.value = o || [];
    counts.value = c || {};
  } catch (e) {
    /* ignore */
  }
}
usePolling(load, 30);

async function loadDetail() {
  const res: any = await http
    .get("/deviceStat/detail", {
      params: {
        port_code: selectedPort.value || undefined,
        page: pag.current,
        size: pag.pageSize,
      },
    })
    .catch(() => null);
  detailRows.value = res?.content || [];
  pag.total = Number(res?.count || 0);
}
usePolling(loadDetail, 60);

function onPage(p: any) {
  pag.current = p.current;
  pag.pageSize = p.pageSize;
  loadDetail();
}

const portMap = computed(() => {
  const m: Record<string, any> = {};
  byOrg.value.forEach((r) => {
    m[r.port] = m[r.port] || {};
    m[r.port][r.status] = Number(r.c);
  });
  return m;
});

function onPortSelect(portName: string) {
  selectedPort.value = portName;
  pag.current = 1;
  loadDetail();
}

const sideOption = computed(() => {
  const st = selectedPort.value
    ? portMap.value[selectedPort.value] || {}
    : statusAgg();
  const colorMap: Record<string, string> = {
    RUNNING: "#52c41a",
    IDLE: "#35c6ff",
    FAULT: "#e5484d",
    OFF: "#6c7883",
  };
  const nameMap: Record<string, string> = {
    RUNNING: "运行",
    IDLE: "待机",
    FAULT: "故障",
    OFF: "停机",
  };
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "item" },
    legend: {
      bottom: 0,
      textStyle: { color: "rgba(207,233,255,.75)", fontSize: 11 },
    },
    series: [
      {
        type: "pie",
        radius: ["42%", "66%"],
        center: ["50%", "44%"],
        label: { show: false },
        data: ["RUNNING", "IDLE", "FAULT", "OFF"]
          .map((k) => ({
            name: nameMap[k],
            value: Number(st[k] || 0),
            itemStyle: { color: colorMap[k] },
          }))
          .filter((x) => x.value > 0),
      },
    ],
  };
});

function statusAgg() {
  const agg: Record<string, number> = {};
  byOrg.value.forEach((r) => {
    agg[r.status] = (agg[r.status] || 0) + Number(r.c);
  });
  return agg;
}

const columns = [
  { title: "编号", dataIndex: "code", key: "code", width: 90 },
  { title: "名称", dataIndex: "name", key: "name", width: 140 },
  {
    title: "类型",
    dataIndex: "device_type",
    key: "device_type",
    width: 80,
    customRender: ({ text }: any) =>
      ({
        AGV: "无人车",
        LIFT: "吊装",
        CAR: "检疫",
        COLLECT: "汇总",
        SERVER: "服务器",
        NETWORK: "网络",
        STORAGE: "存储",
      })[text] || text,
  },
  { title: "状态", key: "status", width: 70 },
];
</script>

<style scoped lang="scss">
.es-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.es-board {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
  .es-map {
    flex: 1.4;
    min-width: 0;
    position: relative;
    // 3D 地图模块全屏：固定铺满视口，其他元素全部被覆盖
    &.es-map-fs {
      position: fixed;
      inset: 0;
      z-index: 2000;
      background: #04101f;
    }
    :deep(.panel-box) {
      height: 100%;
      background: linear-gradient(
        160deg,
        #062038 0%,
        #0a2f4f 55%,
        #041a2e 100%
      );
      .pb-title {
        color: #cfe9ff;
        letter-spacing: 1px;
      }
      .pb-tools {
        color: #7fd6ff;
        cursor: pointer;
        &:hover {
          color: #ffd04b;
        }
      }
    }
    :deep(.pb-body) {
      height: calc(100% - 30px);
    }
  }
  .es-side {
    width: 360px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    overflow: hidden; // 小屏高度不足时硬裁剪，防撑破页面
    :deep(.panel-box) {
      height: auto;
    }
    :deep(.panel-box:first-child) {
      flex-shrink: 0;
      height: 260px; // 饼图定高，echarts 需要确定的容器高度
    }
    :deep(.panel-box:last-child) {
      flex: 1;
      min-height: 0;
      :deep(.pb-body) {
        height: calc(100% - 30px);
        min-height: 0;
        overflow: hidden;
      }
    }
    // 深色表格（透明底 + 亮字，融入大屏）
    :deep(.ant-table) {
      background: transparent;
      color: #cfe9ff;
    }
    :deep(.ant-table-thead > tr > th) {
      background: rgba(53, 198, 255, 0.12);
      color: #cfe9ff;
      border-bottom: 1px solid rgba(53, 198, 255, 0.25);
    }
    :deep(.ant-table-tbody > tr > td) {
      border-bottom: 1px solid rgba(53, 198, 255, 0.15);
    }
    :deep(.ant-table-tbody > tr:hover > td) {
      background: rgba(53, 198, 255, 0.08);
    }
    :deep(.ant-pagination) {
      .ant-pagination-item {
        background: transparent;
        border-color: rgba(53, 198, 255, 0.3);
        a {
          color: #cfe9ff;
        }
      }
      .ant-pagination-item-active {
        border-color: #35c6ff;
        a {
          color: #35c6ff;
        }
      }
    }
  }
}
.es-video {
  flex-shrink: 0;
  height: 252px;
  :deep(.panel-box) {
    height: 100%;
    .esv-ports {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      .esv-label {
        font-size: 12px;
        color: rgba(207, 233, 255, 0.7);
        flex-shrink: 0;
      }
      .esv-port-group {
        flex: 1;
        overflow-x: auto;
      }
    }
    .esv-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 10px;
      .esv-cell {
        position: relative;
        height: 140px;
        border: 1px solid rgba(0, 136, 240, 0.3);
        border-radius: 6px;
        overflow: hidden;
        background: #091f29;
        .esv-sim {
          position: absolute;
          inset: 0;
        }
        .esv-name {
          position: absolute;
          left: 8px;
          bottom: 6px;
          font-size: 11px;
          color: #cfe9ff;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
        }
      }
    }
  }
}
</style>
