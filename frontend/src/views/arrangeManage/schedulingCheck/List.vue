<template>
  <ListLayout>
    <template #form>
      <a-form layout="inline" class="query-form">
        <a-form-item label="人员姓名">
          <a-input
            v-model:value="query.person_name"
            placeholder="请输入姓名"
            allow-clear
            style="width: 150px"
          />
        </a-form-item>
        <a-form-item label="月份">
          <a-month-picker
            v-model:value="queryMonth"
            value-format="YYYY-MM"
            style="width: 130px"
          />
        </a-form-item>
        <a-button type="primary" :loading="loading" @click="onSearch"
          >查询</a-button
        >
        <a-button style="margin-left: 8px" @click="onReset">重置</a-button>
      </a-form>
    </template>
    <template #tools>
      <a-space>
        <a-button
          type="primary"
          :disabled="!selectedIds.length"
          @click="onCheck(true)"
          >通过（{{ selectedIds.length }}）</a-button
        >
        <a-button danger :disabled="!selectedIds.length" @click="onCheck(false)"
          >不通过</a-button
        >
      </a-space>
    </template>
    <template #table="{ height }">
      <DataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="pagination"
        :scroll="{ y: height }"
        :row-selection="{
          selectedRowKeys: selectedIds,
          onChange: (k: any) => (selectedIds = k),
        }"
        @change="onTableChange"
      >
        <template #bodyCell="{ column }">
          <template v-if="column.key === 'status'">
            <a-tag color="orange">待审核</a-tag>
          </template>
        </template>
      </DataTable>
    </template>
  </ListLayout>
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { computed, onMounted, reactive, ref } from "vue";
import { useRequestList } from "@/hooks/useRequestList";
import http from "@/utils/http";

onMounted(() => {
  onQuery({}); // 挂载即加载待审列表（此前从未调用，表格恒为空）
});

const query = reactive<any>({ person_name: "", month: undefined });
const queryMonth = computed({
  get: () => query.month,
  set: (v: any) => (query.month = v),
});
const { data, loading, pagination, onQuery, refresh } = useRequestList(
  (params: any) => http.get("/schedule/check/page", { params }) as any,
);
function onSearch() {
  onQuery({ ...query });
}
function onReset() {
  query.person_name = "";
  query.month = undefined;
  onQuery({});
}
function onTableChange(pag: any) {
  pagination.current = pag.current;
  pagination.pageSize = pag.pageSize;
  refresh();
}

const columns = [
  { title: "日期", dataIndex: "sch_date", key: "sch_date", width: 110 },
  { title: "人员", dataIndex: "person_name", key: "person_name", width: 110 },
  { title: "机构", dataIndex: "org_name", key: "org_name", width: 160 },
  { title: "班次", dataIndex: "shift_name", key: "shift_name", width: 90 },
  { title: "岗位", dataIndex: "post_name", key: "post_name", width: 110 },
  { title: "状态", key: "status", width: 90 },
];

const selectedIds = ref<number[]>([]);
async function onCheck(pass: boolean) {
  if (!selectedIds.value.length) return;
  Modal.confirm({
    title: pass ? "审核通过" : "审核不通过",
    content: `确认对勾选的 ${selectedIds.value.length} 条排班执行「${pass ? "通过" : "不通过"}」？`,
    onOk: async () => {
      await http.put(`/schedule/check/${pass}`, { ids: selectedIds.value });
      message.success(`审核完成`);
      selectedIds.value = [];
      refresh();
    },
  });
}
</script>

<style scoped lang="scss">
.query-form :deep(.ant-form-item) {
  margin-right: 12px;
  margin-bottom: 8px;
}
</style>
