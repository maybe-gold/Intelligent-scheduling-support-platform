<template>
  <ListLayout>
    <template #form>
      <a-form layout="inline" class="query-form">
        <a-form-item label="关键字">
          <a-input v-model:value="query.name" placeholder="指标名称/编码" allow-clear style="width: 170px" />
        </a-form-item>
        <a-form-item label="范围">
          <a-select v-model:value="query.scope" placeholder="全部" allow-clear style="width: 110px" :options="dictOptions('INDICATOR_SCOPE')" />
        </a-form-item>
        <a-form-item label="类别">
          <a-select v-model:value="query.category" placeholder="全部" allow-clear style="width: 110px" :options="dictOptions('INDICATOR_CATEGORY')" />
        </a-form-item>
        <a-button type="primary" :loading="loading" @click="onSearch">查询</a-button>
        <a-button style="margin-left: 8px" @click="onReset">重置</a-button>
      </a-form>
    </template>
    <template #tools>
      <a-button type="primary" @click="openEditor(null)">
        <template #icon><plus-outlined /></template>新建预警指标
      </a-button>
    </template>
    <template #table="{ height }">
      <DataTable :columns="columns" :data="data" :loading="loading" :pagination="pagination"
        :scroll="{ y: height }" @change="onTableChange">
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'level'">
            <a-tag :color="record.level === 'RED' ? 'red' : 'orange'">{{ record.level === "RED" ? "红色一级" : "黄色二级" }}</a-tag>
          </template>
          <template v-else-if="column.key === 'scope'">{{ dicText("INDICATOR_SCOPE", record.scope) }}</template>
          <template v-else-if="column.key === 'category'">{{ dicText("INDICATOR_CATEGORY", record.category) }}</template>
          <template v-else-if="column.key === 'thresholds'">
            <span class="th-red">红 {{ record.red_threshold ?? "-" }}</span>
            <a-divider type="vertical" />
            <span class="th-yellow">黄 {{ record.yellow_threshold ?? "-" }}</span>
            {{ record.unit }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a class="text-blue-600" @click="openEditor(record)">编辑</a>
            <a-divider type="vertical" />
            <a class="text-danger" @click="onDelete(record)">删除</a>
          </template>
        </template>
      </DataTable>
    </template>
  </ListLayout>

  <RuleEditModal ref="editorRef" @saved="refresh" />
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";
import { onMounted, reactive, ref } from "vue";
import { useRequestList } from "@/hooks/useRequestList";
import { useDataDicStore } from "@/store/dict";
import http from "@/utils/http";
import RuleEditModal from "./EditModal.vue";

const { getDicOptions, getDicTextByValue } = useDataDicStore();
const dictOptions = (code: string) => getDicOptions(code).map((v) => ({ label: v.name, value: v.code }));
const dicText = (code: string, value: string) => getDicTextByValue(code, value);

const query = reactive<any>({ name: "", scope: undefined, category: undefined });
const { data, loading, pagination, onQuery, refresh } = useRequestList(
  (params: any) => http.get("/warningIndicator/page", { params }) as any
);
function onSearch() { onQuery({ ...query }); }
function onReset() { query.name = ""; query.scope = undefined; query.category = undefined; onQuery({}); }
function onTableChange(pag: any) { pagination.current = pag.current; pagination.pageSize = pag.pageSize; refresh(); }

const columns = [
  { title: "编码", dataIndex: "code", key: "code", width: 130 },
  { title: "指标名称", dataIndex: "name", key: "name", width: 180 },
  { title: "范围", key: "scope", width: 80 },
  { title: "类别", key: "category", width: 90 },
  { title: "默认等级", key: "level", width: 100 },
  { title: "计算表达式", dataIndex: "expr", key: "expr" },
  { title: "阈值（红/黄）", key: "thresholds", width: 190 },
  { title: "数据源", dataIndex: "data_source", key: "data_source", width: 150 },
  { title: "操作", key: "action", width: 130, fixed: "right" }
];

const editorRef = ref<any>(null);
function openEditor(record: any) {
  editorRef.value?.open(record);
}
function onDelete(record: any) {
  Modal.confirm({
    title: "删除确认",
    content: `确认删除预警指标「${record.name}」？`,
    onOk: async () => {
      await http.delete(`/warningIndicator/${record.id}`);
      message.success("删除成功");
      refresh();
    }
  });
}

onMounted(() => onQuery({}));
</script>

<style scoped lang="scss">
.query-form :deep(.ant-form-item) { margin-right: 12px; margin-bottom: 8px; }
.text-danger { color: #e5484d; cursor: pointer; }
.th-red { color: #e5484d; }
.th-yellow { color: #faad14; }
</style>
