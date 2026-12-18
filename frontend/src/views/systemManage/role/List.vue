<template>
  <ListLayout>
    <template #tools>
      <a-button type="primary" v-permission-tip="'ROLELIST_ADD'" @click="openEdit(null)">
        <template #icon><plus-outlined /></template>新增角色
      </a-button>
    </template>
    <template #table>
      <DataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'action'">
            <a class="text-blue-600" v-permission-tip="'ROLELIST_EDIT'" @click="openEdit(record)">编辑</a>
            <a-divider type="vertical" />
            <a class="text-blue-600" @click="openAuth(record)">授权</a>
            <a-divider type="vertical" />
            <a class="text-danger" v-permission-tip="'ROLELIST_DELETE'" @click="onDelete(record)">删除</a>
          </template>
        </template>
      </DataTable>
    </template>
  </ListLayout>

  <!-- 新增/编辑角色 -->
  <a-modal
    v-model:visible="editVisible"
    :title="form.id ? '编辑角色' : '新增角色'"
    :confirm-loading="saving"
    @ok="onSave"
  >
    <a-form layout="vertical">
      <a-form-item label="角色编码" required>
        <a-input v-model:value="form.code" placeholder="如 PORT_ADMIN" />
      </a-form-item>
      <a-form-item label="角色名称" required>
        <a-input v-model:value="form.name" placeholder="如 口岸管理员" />
      </a-form-item>
      <a-form-item label="备注">
        <a-textarea v-model:value="form.note" :rows="2" placeholder="角色职责说明" />
      </a-form-item>
    </a-form>
  </a-modal>

  <!-- 菜单授权（树勾选，保存自动补父级；弹窗固定高，菜单多时仅树滚动） -->
  <a-modal
    v-model:visible="authVisible"
    :title="`菜单授权 · ${authRole?.name || ''}`"
    :confirm-loading="authSaving"
    width="480px"
    @ok="onSaveAuth"
  >
    <div class="auth-tree-box">
      <a-spin v-if="!menuTree.length" />
      <a-tree
        v-else
        v-model:checkedKeys="checkedKeys"
        checkable
        default-expand-all
        :tree-data="menuTree"
        :field-names="{ children: 'children', title: 'name', key: 'id' }"
      />
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";
import { onMounted, reactive, ref } from "vue";
import http from "@/utils/http";

const data = ref<any[]>([]);
const loading = ref(false);

const columns = [
  { title: "ID", dataIndex: "id", key: "id", width: 70 },
  { title: "角色编码", dataIndex: "code", key: "code", width: 170 },
  { title: "角色名称", dataIndex: "name", key: "name", width: 170 },
  { title: "备注", dataIndex: "note", key: "note" },
  { title: "操作", key: "action", width: 180, fixed: "right" }
];

async function load() {
  loading.value = true;
  try {
    data.value = (await http.get("/role")) as any;
  } finally {
    loading.value = false;
  }
}

// ========== 新增/编辑 ==========
const editVisible = ref(false);
const saving = ref(false);
const form = reactive<any>({});
function openEdit(record: any) {
  Object.assign(form, record ?? { id: null, code: "", name: "", note: "" });
  editVisible.value = true;
}
async function onSave() {
  if (!form.code || !form.name) return message.warning("请填写角色编码和名称");
  saving.value = true;
  try {
    if (form.id) {
      await http.put(`/role/${form.id}`, { code: form.code, name: form.name, note: form.note });
    } else {
      await http.post("/role", { code: form.code, name: form.name, note: form.note });
    }
    message.success("保存成功");
    editVisible.value = false;
    load();
  } finally {
    saving.value = false;
  }
}

// ========== 删除 ==========
function onDelete(record: any) {
  Modal.confirm({
    title: "删除角色",
    content: `确认删除「${record.name}」？将同时解除该角色的菜单授权与用户关联。`,
    onOk: async () => {
      await http.delete(`/role/${record.id}`);
      message.success("已删除");
      load();
    }
  });
}

// ========== 菜单授权 ==========
const authVisible = ref(false);
const authSaving = ref(false);
const authRole = ref<any>(null);
const menuTree = ref<any[]>([]);
const checkedKeys = ref<number[]>([]);
async function openAuth(record: any) {
  authRole.value = record;
  checkedKeys.value = [];
  menuTree.value = [];
  authVisible.value = true;
  const [tree, checked] = (await Promise.all([
    http.get("/menu/all"),
    http.get("/role/menus", { params: { roleId: record.id } })
  ])) as any[];
  menuTree.value = tree;
  checkedKeys.value = checked;
}
async function onSaveAuth() {
  if (!authRole.value) return;
  authSaving.value = true;
  try {
    await http.put(`/role/${authRole.value.id}/menus`, { menu_ids: checkedKeys.value });
    message.success("授权已保存");
    authVisible.value = false;
  } finally {
    authSaving.value = false;
  }
}

onMounted(load);
</script>

<style scoped lang="scss">
// 授权弹窗固定高：菜单再多也只是树内滚动，弹窗与按钮不超出屏幕
.auth-tree-box {
  height: 420px;
  max-height: 55vh;
  overflow-y: auto;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  padding: 8px;
}
.text-blue-600 { color: #00599c; cursor: pointer; }
.text-danger { color: #e5484d; cursor: pointer; }
</style>
