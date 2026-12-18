<template>
  <ListLayout>
    <template #form>
      <a-form layout="inline" class="query-form">
        <a-form-item label="登录名">
          <a-input v-model:value="query.username" placeholder="请输入登录名" allow-clear style="width: 160px" />
        </a-form-item>
        <a-form-item label="姓名">
          <a-input v-model:value="query.true_name" placeholder="请输入姓名" allow-clear style="width: 160px" />
        </a-form-item>
        <a-form-item label="所属口岸">
          <a-select
            v-model:value="query.org_code"
            placeholder="全部"
            allow-clear
            style="width: 160px"
            :options="portOptions"
          />
        </a-form-item>
        <a-button type="primary" :loading="loading" @click="onSearch">查询</a-button>
        <a-button style="margin-left: 8px" @click="onReset">重置</a-button>
      </a-form>
    </template>
    <template #tools>
      <a-space>
        <a-button type="primary" v-permission-tip="'USERLIST_ADD'" @click="openAdd">
          <template #icon><plus-outlined /></template>新增
        </a-button>
      </a-space>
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
          <template v-if="column.key === 'status'">
            <a-tag :color="record.status === 1 ? 'green' : 'red'">
              {{ record.status === 1 ? "启用" : "停用" }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a class="text-blue-600" v-permission-tip="'USERLIST_EDIT'" @click="openEdit(record)">编辑</a>
            <a-divider type="vertical" />
            <a-popconfirm title="确认重置密码为 123456？" @confirm="onResetPwd(record)">
              <a class="text-blue-600">重置密码</a>
            </a-popconfirm>
            <a-divider type="vertical" />
            <a class="text-danger" @click="onDelete(record)">删除</a>
          </template>
        </template>
      </DataTable>
    </template>
  </ListLayout>

  <!-- 新增/编辑 -->
  <a-modal
    v-model:visible="modalVisible"
    :title="form.id ? '编辑用户' : '新增用户'"
    :confirm-loading="saving"
    @ok="onSave"
  >
    <a-form layout="vertical">
      <a-row :gutter="12">
        <a-col :span="12">
          <a-form-item label="登录名" required>
            <a-input v-model:value="form.username" :disabled="!!form.id" placeholder="请输入登录名" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="姓名" required>
            <a-input v-model:value="form.true_name" placeholder="请输入姓名" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="性别">
            <a-select v-model:value="form.sex" :options="sexOptions" placeholder="请选择性别" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="手机号">
            <a-input v-model:value="form.phone" placeholder="请输入手机号" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="所属口岸">
            <a-select v-model:value="form.org_code" :options="portOptions" allow-clear placeholder="请选择所属口岸" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="所属部门">
            <a-tree-select
              v-model:value="form.dept_id"
              :tree-data="deptTree"
              placeholder="请选择"
              allow-clear
              tree-default-expand-all
              :field-names="{ children: 'children', label: 'name', value: 'id' }"
            />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="角色">
            <a-select v-model:value="form.role_ids" mode="multiple" :options="roleOptions" placeholder="请选择角色" />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="状态">
            <a-select v-model:value="form.status" :options="statusOptions" placeholder="请选择状态" />
          </a-form-item>
        </a-col>
      </a-row>
    </a-form>
  </a-modal>
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { PlusOutlined } from "@ant-design/icons-vue";
import { onMounted, reactive, ref } from "vue";
import { useRequestList } from "@/hooks/useRequestList";
import http from "@/utils/http";

// ========== 查询 ==========
const query = reactive({ username: "", true_name: "", org_code: undefined as string | undefined });
const { data, loading, pagination, onQuery, refresh } = useRequestList(
  (params: any) => http.get("/user/page", { params }) as any
);
function onSearch() {
  onQuery({ ...query });
}
function onReset() {
  query.username = "";
  query.true_name = "";
  query.org_code = undefined;
  onQuery({});
}
function onTableChange(pag: any) {
  pagination.current = pag.current;
  pagination.pageSize = pag.pageSize;
  refresh();
}

const columns = [
  { title: "登录名", dataIndex: "username", key: "username", width: 120 },
  { title: "姓名", dataIndex: "true_name", key: "true_name", width: 110 },
  { title: "性别", dataIndex: "sex", key: "sex", width: 70,
    // 只认 1/2；缺失或脏数据显示 "-"（原来 undefined 会错显示成"男"）
    customRender: ({ text }: any) => (text === 2 ? "女" : text === 1 ? "男" : "-") },
  { title: "手机号", dataIndex: "phone", key: "phone", width: 130 },
  { title: "所属口岸", dataIndex: "org_code", key: "org_code", width: 100 },
  { title: "状态", key: "status", width: 80 },
  { title: "创建时间", dataIndex: "created_at", key: "created_at", width: 160 },
  { title: "操作", key: "action", width: 200, fixed: "right" }
];

// ========== 下拉数据 ==========
const portOptions = ref<any[]>([]);
const roleOptions = ref<any[]>([]);
const deptTree = ref<any[]>([]);
const sexOptions = [
  { label: "男", value: 1 },
  { label: "女", value: 2 }
];
const statusOptions = [
  { label: "启用", value: 1 },
  { label: "停用", value: 0 }
];

async function loadOptions() {
  const ports: any = await http.get("/port/listByType", { params: { portType: "" } });
  portOptions.value = (ports || []).map((p: any) => ({ label: p.portName, value: p.portNo }));
  const roles: any = await http.get("/role");
  roleOptions.value = (roles || []).map((r: any) => ({ label: r.name, value: r.id }));
  const tree: any = await http.get("/department/treeList");
  deptTree.value = tree || [];
}

// ========== 新增/编辑 ==========
const modalVisible = ref(false);
const saving = ref(false);
const form = reactive<any>({});

function openAdd() {
  Object.assign(form, {
    id: null, username: "", true_name: "", sex: 1, phone: "",
    org_code: undefined, dept_id: undefined, role_ids: [], status: 1
  });
  modalVisible.value = true;
}
async function openEdit(record: any) {
  const detail: any = await http.get(`/user/${record.id}`);
  const roleRes: any = await http.get("/user/roles", { params: { userId: record.id } }).catch(() => null);
  Object.assign(form, {
    id: record.id,
    username: detail.username,
    true_name: detail.true_name,
    sex: detail.sex,
    phone: detail.phone,
    org_code: detail.org_code,
    dept_id: detail.dept_id,
    status: detail.status,
    role_ids: roleRes?.data || []
  });
  modalVisible.value = true;
}
async function onSave() {
  if (!form.username || !form.true_name) {
    message.warning("请填写登录名和姓名");
    return;
  }
  saving.value = true;
  try {
    if (form.id) {
      await http.put(`/user/${form.id}`, { ...form });
      message.success("修改成功");
    } else {
      await http.post("/user", { ...form });
      message.success("新增成功（初始密码 123456）");
    }
    modalVisible.value = false;
    refresh();
  } finally {
    saving.value = false;
  }
}
function onDelete(record: any) {
  Modal.confirm({
    title: "删除确认",
    content: `确认删除用户「${record.true_name || record.username}」？`,
    onOk: async () => {
      await http.delete(`/user/${record.id}`);
      message.success("删除成功");
      refresh();
    }
  });
}
async function onResetPwd(record: any) {
  await http.put(`/user/resetPassword/${record.id}`);
  message.success("密码已重置为 123456");
}

onMounted(() => {
  onQuery({});
  loadOptions();
});
</script>

<style scoped lang="scss">
.query-form {
  :deep(.ant-form-item) {
    margin-right: 12px;
    margin-bottom: 8px;
  }
}
.text-danger {
  color: #e5484d;
  cursor: pointer;
}
</style>
