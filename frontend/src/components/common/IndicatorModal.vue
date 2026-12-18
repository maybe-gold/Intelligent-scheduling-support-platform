<template>
  <a-modal
    v-model:visible="visible"
    :title="title"
    width="860px"
    :footer="null"
    class="indicator-modal"
  >
    <!-- 指标口径 -->
    <div class="im-metric">
      <div class="im-metric-name">
        <fund-outlined /> {{ metricName }}
      </div>
      <div class="im-metric-formula" v-if="formula">指标口径：{{ formula }}</div>
    </div>

    <!-- 查询条件 -->
    <div class="im-filter">
      <slot name="filter">
        <span class="im-filter-tip">{{ filterTip }}</span>
      </slot>
      <a-space>
        <a-button size="small" @click="doExport"><download-outlined /> 导出</a-button>
        <a-button size="small" type="primary" @click="loadData"><reload-outlined /> 刷新</a-button>
      </a-space>
    </div>

    <!-- 明细表格 -->
    <a-table
      :columns="wrappedColumns"
      :data-source="rows"
      :loading="loading"
      size="small"
      :locale="{ emptyText: t('common.noData') }"
      :pagination="{ ...pag, size: 'small', showTotal: (t: number) => `共 ${t} 条` }"
      :scroll="{ y: 380 }"
      @change="onPage"
    />
  </a-modal>
</template>

<script setup lang="ts">
// 指标详情弹窗：口径 + 明细表 + 导出（全站 20+ 处复用）
import {
  DownloadOutlined,
  FundOutlined,
  ReloadOutlined
} from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, nextTick, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import http from "@/utils/http";
import { dash } from "@/utils/format";

const props = defineProps<{
  title?: string;
  detailUrl?: string; // /details/xxx
  metricName?: string;
  formula?: string;
  columns?: any[];
  filterTip?: string;
  fixedParams?: Record<string, any>;
  exportName?: string;
}>();

const { t } = useI18n();
// 明细表空值兜底：与 DataTable 同策略——没有 customRender 的列注入 dash()，
// 父组件自定义的 customRender / 插槽列不受影响
const wrappedColumns = computed(() =>
  (props.columns ?? []).map((c) =>
    c.customRender ? c : { ...c, customRender: ({ text }: any) => dash(text) }
  )
);

const visible = ref(false);
const loading = ref(false);
const rows = ref<any[]>([]);
const pag = reactive({ current: 1, pageSize: 20, total: 0 });

async function open(params: Record<string, any> = {}) {
  visible.value = true;
  // 父组件常在设置 cfg 后同步调 open()，等一个渲染周期让 props（detailUrl 等）更新到位
  await nextTick();
  await loadData(params);
}
defineExpose({ open });

async function loadData(extra: Record<string, any> = {}) {
  loading.value = true;
  try {
    const res: any = await http.get(props.detailUrl, {
      params: { ...props.fixedParams, ...extra, page: pag.current, size: pag.pageSize }
    });
    rows.value = res?.content || [];
    pag.total = Number(res?.count || 0);
  } finally {
    loading.value = false;
  }
}

function onPage(p: any) {
  pag.current = p.current;
  pag.pageSize = p.pageSize;
  loadData();
}

async function doExport() {
  try {
    const res = await http.get(`${props.detailUrl}/export`, {
      params: { ...props.fixedParams, page: 1, size: 10000 },
      responseType: "blob"
    });
    const blob = new Blob([res as any], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${props.exportName || props.metricName}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
    message.success("导出成功");
  } catch (e) {
    message.error("导出失败（该指标导出功能即将开放）");
  }
}
</script>

<style scoped lang="scss">
.im-metric {
  background: linear-gradient(90deg, rgba(0, 89, 156, 0.06), transparent);
  border-left: 3px solid #00599c;
  padding: 8px 12px;
  border-radius: 4px;
  margin-bottom: 12px;
  .im-metric-name {
    font-weight: 600;
    color: #16283c;
  }
  .im-metric-formula {
    margin-top: 4px;
    font-size: 12px;
    color: #7a8699;
    line-height: 1.6;
  }
}
.im-filter {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  .im-filter-tip {
    font-size: 12px;
    color: #9aa4b1;
  }
}
</style>
