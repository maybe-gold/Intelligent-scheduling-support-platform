<template>
  <ListLayout>
    <template #form>
      <a-form layout="inline" class="query-form">
        <a-form-item label="操作人">
          <a-input
            v-model:value="query.user_name"
            placeholder="请输入操作人"
            allow-clear
            style="width: 160px"
          />
        </a-form-item>
        <a-button type="primary" :loading="loading" @click="onSearch">查询</a-button>
        <a-button style="margin-left: 8px" @click="onReset">重置</a-button>
      </a-form>
    </template>
    <template #table="{ height }">
      <DataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="pagination"
        :scroll="{ y: height }"
        @change="onTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'method'">
            <a-tag :color="methodColor(record.method)">{{ record.method }}</a-tag>
          </template>
          <template v-else-if="column.key === 'cost_ms'">
            {{ record.cost_ms ?? 0 }} ms
          </template>
          <template v-else-if="column.key === 'op'">
            <a class="text-blue-600" @click="openDetail(record)">详情</a>
          </template>
        </template>
      </DataTable>
    </template>
  </ListLayout>

  <!-- 日志详情（后端 accessLog 中间件自动记录写操作） -->
  <a-modal v-model:visible="detailVisible" title="操作日志详情" :footer="null" width="640px">
    <a-descriptions v-if="detail" bordered size="small" :column="1">
      <a-descriptions-item label="操作人">{{ detail.user_name }}</a-descriptions-item>
      <a-descriptions-item label="模块">{{ detail.module }}</a-descriptions-item>
      <a-descriptions-item label="操作">{{ detail.action }}</a-descriptions-item>
      <a-descriptions-item label="方法">
        <a-tag :color="methodColor(detail.method)">{{ detail.method }}</a-tag>
      </a-descriptions-item>
      <a-descriptions-item label="URL">
        <span class="log-url">{{ detail.url }}</span>
      </a-descriptions-item>
      <a-descriptions-item label="IP">{{ detail.ip }}</a-descriptions-item>
      <a-descriptions-item label="耗时">{{ detail.cost_ms ?? 0 }} ms</a-descriptions-item>
      <a-descriptions-item label="时间">{{ detail.created_at }}</a-descriptions-item>
    </a-descriptions>
  </a-modal>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { useRequestList } from "@/hooks/useRequestList";
import http from "@/utils/http";

const query = reactive<{ user_name: string }>({ user_name: "" });
const { data, loading, pagination, onQuery, refresh } = useRequestList(
  (params: any) => http.get("/operateLog", { params }) as any
);
// 挂载即加载首屏日志（否则表格初始为空，需手点查询）
onMounted(() => onQuery({}));
function onSearch() {
  onQuery({ ...query });
}
function onReset() {
  query.user_name = "";
  onQuery({});
}
function onTableChange(pag: any) {
  pagination.current = pag.current;
  pagination.pageSize = pag.pageSize;
  refresh();
}

const columns = [
  { title: "ID", dataIndex: "id", key: "id", width: 80 },
  { title: "操作人", dataIndex: "user_name", key: "user_name", width: 120 },
  { title: "模块", dataIndex: "module", key: "module", width: 120 },
  { title: "操作", dataIndex: "action", key: "action", ellipsis: true },
  { title: "方法", dataIndex: "method", key: "method", width: 90 },
  { title: "IP", dataIndex: "ip", key: "ip", width: 140 },
  { title: "耗时", dataIndex: "cost_ms", key: "cost_ms", width: 90 },
  { title: "时间", dataIndex: "created_at", key: "created_at", width: 170 },
  { title: "操作", key: "op", width: 80, fixed: "right" }
];

function methodColor(method: string) {
  const map: Record<string, string> = {
    POST: "green",
    PUT: "orange",
    DELETE: "red"
  };
  return map[method] || "blue";
}

// ========== 详情 ==========
const detailVisible = ref(false);
const detail = ref<any>(null);
function openDetail(record: any) {
  detail.value = record;
  detailVisible.value = true;
}
</script>

<style scoped lang="scss">
.query-form :deep(.ant-form-item) {
  margin-right: 12px;
  margin-bottom: 8px;
}
.text-blue-600 { color: #00599c; cursor: pointer; }
.log-url {
  font-family: Consolas, monospace;
  font-size: 12px;
  word-break: break-all;
}
</style>
