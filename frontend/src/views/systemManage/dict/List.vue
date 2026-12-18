<template>
  <ListLayout>
    <template #form>
      <a-form layout="inline" class="query-form">
        <a-form-item label="字典名称">
          <a-input
            v-model:value="kw"
            placeholder="按名称/编码过滤"
            allow-clear
            style="width: 180px"
          />
        </a-form-item>
      </a-form>
    </template>
    <template #tools>
      <a-button type="primary" v-permission-tip="'DICTLIST_ADD'" @click="openGroupEdit(null)">
        <template #icon><plus-outlined /></template>新增字典组
      </a-button>
    </template>
    <template #table>
      <div class="dict-pane">
        <!-- 左：字典组列表 -->
        <div class="dp-left">
          <div
            v-for="g in filteredGroups"
            :key="g.id"
            class="dp-group"
            :class="{ active: g.id === groupId }"
            @click="selectGroup(g)"
          >
            <div class="dp-main">
              <span class="dp-name">{{ g.name }}</span>
              <span class="dp-code">{{ g.code }}</span>
            </div>
            <span class="dp-ops" @click.stop>
              <edit-outlined v-permission-tip="'DICTLIST_EDIT'" @click="openGroupEdit(g)" />
              <delete-outlined v-permission-tip="'DICTLIST_DELETE'" @click="onDeleteGroup(g)" />
            </span>
          </div>
          <div v-if="!filteredGroups.length" class="dp-empty">暂无字典组</div>
        </div>
        <!-- 右：字典值 -->
        <div class="dp-right">
          <div class="dp-right-head">
            <span class="dp-right-title">
              {{ curGroup ? `${curGroup.name}（${curGroup.code}）` : "请选择左侧字典组" }}
            </span>
            <a-button
              v-if="curGroup"
              size="small"
              type="primary"
              v-permission-tip="'DICTLIST_ADD'"
              @click="openValueEdit(null)"
            >
              新增字典值
            </a-button>
          </div>
          <DataTable
            :columns="valueColumns"
            :data="values"
            :loading="valuesLoading"
            :pagination="false"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'op'">
                <a class="text-blue-600" v-permission-tip="'DICTLIST_EDIT'" @click="openValueEdit(record)">编辑</a>
                <a-divider type="vertical" />
                <a class="text-danger" v-permission-tip="'DICTLIST_DELETE'" @click="onDeleteValue(record)">删除</a>
              </template>
            </template>
          </DataTable>
        </div>
      </div>
    </template>
  </ListLayout>

  <!-- 新增/编辑字典组 -->
  <a-modal
    v-model:visible="groupVisible"
    :title="groupForm.id ? '编辑字典组' : '新增字典组'"
    :confirm-loading="groupSaving"
    @ok="onSaveGroup"
  >
    <a-form layout="vertical">
      <a-form-item label="编码" required>
        <a-input
          v-model:value="groupForm.code"
          placeholder="如 TRADE_TYPE"
          :disabled="!!groupForm.id"
        />
      </a-form-item>
      <a-form-item label="名称" required>
        <a-input v-model:value="groupForm.name" placeholder="如 贸易类型" />
      </a-form-item>
    </a-form>
    <p v-if="groupForm.id" class="dp-tip">编码已被子项引用，不可修改；如需调整请删除后重建。</p>
  </a-modal>

  <!-- 新增/编辑字典值 -->
  <a-modal
    v-model:visible="valueVisible"
    :title="valueForm.id ? '编辑字典值' : '新增字典值'"
    :confirm-loading="valueSaving"
    @ok="onSaveValue"
  >
    <a-form layout="vertical">
      <a-form-item label="键（code）" required>
        <a-input v-model:value="valueForm.code" placeholder="字典键，如 IMPORT" />
      </a-form-item>
      <a-form-item label="名称" required>
        <a-input v-model:value="valueForm.name" placeholder="显示名称，如 进口" />
      </a-form-item>
      <a-form-item label="排序">
        <a-input-number v-model:value="valueForm.sort" :min="0" style="width: 120px" />
      </a-form-item>
    </a-form>
  </a-modal>
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";
import { computed, onMounted, reactive, ref } from "vue";
import { useDataDicStore } from "@/store/dict";
import http from "@/utils/http";

const dicStore = useDataDicStore();
const kw = ref("");

const groups = ref<any[]>([]);
const groupsLoading = ref(false);
const groupId = ref<number | null>(null);
const curGroup = computed(() => groups.value.find((g) => g.id === groupId.value) || null);
const filteredGroups = computed(() => {
  const k = kw.value.trim().toLowerCase();
  if (!k) return groups.value;
  return groups.value.filter(
    (g) => g.name.toLowerCase().includes(k) || g.code.toLowerCase().includes(k)
  );
});

const valueColumns = [
  { title: "键", dataIndex: "code", key: "code", width: 180 },
  { title: "名称", dataIndex: "name", key: "name" },
  { title: "排序", dataIndex: "sort", key: "sort", width: 80 },
  { title: "操作", key: "op", width: 130, fixed: "right" }
];

async function loadGroups(keepSelection = true) {
  groupsLoading.value = true;
  try {
    groups.value = (await http.get("/dict/list")) as any;
    if (!keepSelection || !groups.value.some((g) => g.id === groupId.value)) {
      groupId.value = groups.value[0]?.id ?? null;
    }
    if (groupId.value) await loadValues();
    else values.value = [];
  } finally {
    groupsLoading.value = false;
  }
}

const values = ref<any[]>([]);
const valuesLoading = ref(false);
async function loadValues() {
  if (!groupId.value) return;
  valuesLoading.value = true;
  try {
    values.value = (await http.get("/dict/values", {
      params: { groupId: groupId.value }
    })) as any;
  } finally {
    valuesLoading.value = false;
  }
}
function selectGroup(g: any) {
  if (groupId.value === g.id) return;
  groupId.value = g.id;
  loadValues();
}

/** 组/值变更后同步刷新全站字典 store（登录时缓存，需主动更新） */
async function refreshGlobalDict() {
  try {
    dicStore.save((await http.get("/dict/tree")) as any);
  } catch {
    /* 刷新失败不影响管理操作 */
  }
}

// ========== 字典组 新增/编辑/删除 ==========
const groupVisible = ref(false);
const groupSaving = ref(false);
const groupForm = reactive<any>({});
function openGroupEdit(record: any) {
  Object.assign(groupForm, record ?? { id: null, code: "", name: "" });
  groupVisible.value = true;
}
async function onSaveGroup() {
  if (!groupForm.code || !groupForm.name) return message.warning("请填写编码和名称");
  groupSaving.value = true;
  try {
    if (groupForm.id) {
      await http.put("/dict/key", { id: groupForm.id, code: groupForm.code, name: groupForm.name });
    } else {
      await http.post("/dict/key", { code: groupForm.code, name: groupForm.name });
    }
    message.success("保存成功");
    groupVisible.value = false;
    await loadGroups();
    refreshGlobalDict();
  } finally {
    groupSaving.value = false;
  }
}
function onDeleteGroup(record: any) {
  Modal.confirm({
    title: "删除字典组",
    content: `确认删除「${record.name}」？该组下所有字典值将一并删除。`,
    onOk: async () => {
      await http.delete(`/dict/key/${record.id}`);
      message.success("已删除");
      await loadGroups(false);
      refreshGlobalDict();
    }
  });
}

// ========== 字典值 新增/编辑/删除 ==========
const valueVisible = ref(false);
const valueSaving = ref(false);
const valueForm = reactive<any>({});
function openValueEdit(record: any) {
  Object.assign(
    valueForm,
    record ?? { id: null, dict_code: curGroup.value?.code, code: "", name: "", sort: 0 }
  );
  valueVisible.value = true;
}
async function onSaveValue() {
  if (!valueForm.code || !valueForm.name) return message.warning("请填写键和名称");
  valueSaving.value = true;
  try {
    const payload = {
      dict_code: curGroup.value?.code,
      code: valueForm.code,
      name: valueForm.name,
      sort: valueForm.sort ?? 0
    };
    if (valueForm.id) await http.put("/dict/value", { id: valueForm.id, ...payload });
    else await http.post("/dict/value", payload);
    message.success("保存成功");
    valueVisible.value = false;
    await loadValues();
    refreshGlobalDict();
  } finally {
    valueSaving.value = false;
  }
}
function onDeleteValue(record: any) {
  Modal.confirm({
    title: "删除字典值",
    content: `确认删除「${record.name}」？`,
    onOk: async () => {
      await http.delete(`/dict/value/${record.id}`);
      message.success("已删除");
      await loadValues();
      refreshGlobalDict();
    }
  });
}

onMounted(() => loadGroups(false));
</script>

<style scoped lang="scss">
.query-form :deep(.ant-form-item) {
  margin-right: 12px;
  margin-bottom: 8px;
}
.dict-pane {
  display: flex;
  gap: 12px;
  height: 100%;
  min-height: 0;
  .dp-left {
    width: 300px;
    flex-shrink: 0;
    border: 1px solid #f0f0f0;
    border-radius: 6px;
    overflow-y: auto;
    padding: 6px;
    .dp-group {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.15s;
      &:hover {
        background: #f5f8fc;
        .dp-ops { opacity: 1; }
      }
      &.active {
        background: #e8f3fd;
        .dp-name { color: #00599c; font-weight: 600; }
        .dp-ops { opacity: 1; }
      }
      .dp-main {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        .dp-name { font-size: 13px; }
        .dp-code {
          font-size: 11px;
          font-family: Consolas, monospace;
          color: #999;
        }
      }
      .dp-ops {
        display: flex;
        gap: 8px;
        opacity: 0;
        transition: opacity 0.15s;
        :deep(.anticon) { color: #8aa4c4; &:hover { color: #00599c; } }
      }
    }
    .dp-empty {
      padding: 24px 0;
      text-align: center;
      color: #bbb;
      font-size: 12px;
    }
  }
  .dp-right {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
    .dp-right-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
      .dp-right-title { font-size: 13px; font-weight: 600; color: #333; }
    }
  }
}
.dp-tip {
  margin: 0;
  font-size: 12px;
  color: #b28a00;
  background: #fffbe6;
  border: 1px solid #ffe58f;
  border-radius: 4px;
  padding: 4px 10px;
}
.text-blue-600 { color: #00599c; cursor: pointer; }
.text-danger { color: #e5484d; cursor: pointer; }
</style>
