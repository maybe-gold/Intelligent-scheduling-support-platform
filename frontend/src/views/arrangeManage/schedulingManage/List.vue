<template>
  <div class="schedule-manage">
    <!-- 模式切换 + 工具条 -->
    <div class="sm-toolbar">
      <a-radio-group v-model:value="mode" size="small" button-style="solid">
        <a-radio-button value="calendar">日历视图</a-radio-button>
        <a-radio-button value="list">列表视图</a-radio-button>
      </a-radio-group>
      <a-space>
        <a-button type="primary" size="small" @click="openAdd(null)">
          <template #icon><plus-outlined /></template>新增排班
        </a-button>
        <a-button size="small" @click="openBatch"><appstore-outlined />批量排班</a-button>
        <a-button size="small" :disabled="!selectedIds.length" @click="onSubmitAudit">提审（{{ selectedIds.length }}）</a-button>
      </a-space>
    </div>

    <!-- 日历视图 -->
    <div v-if="mode === 'calendar'" class="sm-calendar">
      <ScheduleCalendar
        :data="calendarData"
        :shifts="shifts"
        :year="year"
        :month="month"
        @add="openAdd"
        @edit="openEditFromCalendar"
        @monthChange="onMonthChange"
      />
    </div>

    <!-- 列表视图 -->
    <ListLayout v-else>
      <template #form>
        <a-form layout="inline" class="query-form">
          <a-form-item label="人员姓名">
            <a-input v-model:value="query.person_name" placeholder="请输入姓名" allow-clear style="width: 150px" />
          </a-form-item>
          <a-form-item label="月份">
            <a-month-picker v-model:value="queryMonth" value-format="YYYY-MM" style="width: 130px" />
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
          :row-selection="{ selectedRowKeys: selectedIds, onChange: (k: any) => (selectedIds = k), getCheckboxProps: (r: any) => ({ disabled: r.status !== 'draft' }) }"
          @change="onTableChange"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'status'">
              <a-tag :color="statusColor(record.status)">{{ statusText(record.status) }}</a-tag>
            </template>
            <template v-else-if="column.key === 'action'">
              <a class="text-blue-600" @click="openEdit(record)">编辑</a>
              <a-divider type="vertical" />
              <a class="text-danger" @click="onDelete(record)">删除</a>
            </template>
          </template>
        </DataTable>
      </template>
    </ListLayout>

    <!-- 新增/编辑排班 -->
    <a-modal v-model:visible="visible" :title="form.id ? '编辑排班' : '新增排班'" @ok="onSave">
      <a-form layout="vertical">
        <a-row :gutter="12">
          <a-col :span="12">
            <a-form-item label="排班日期" required>
              <a-date-picker v-model:value="form.sch_date" value-format="YYYY-MM-DD" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="排班人员" required>
              <a-select v-model:value="form.person_id" :options="personOptions" show-search option-filter-prop="label" placeholder="请选择排班人员" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="所属机构">
              <a-select v-model:value="form.org_id" :options="orgOptions" allow-clear placeholder="请选择机构" @change="(v: any) => (form.port_code = orgPortMap[v] || null)" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="班次">
              <a-select v-model:value="form.shift_id" :options="shiftOptions" placeholder="请选择班次" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="岗位">
              <a-select v-model:value="form.post_id" :options="postOptions" allow-clear placeholder="请选择岗位" />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>

    <!-- 批量排班 -->
    <a-modal v-model:visible="batchVisible" title="批量排班" @ok="onBatchSave" width="560px">
      <a-form layout="vertical">
        <a-row :gutter="12">
          <a-col :span="12">
            <a-form-item label="开始日期" required>
              <a-date-picker v-model:value="batchForm.start_date" value-format="YYYY-MM-DD" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="结束日期" required>
              <a-date-picker v-model:value="batchForm.end_date" value-format="YYYY-MM-DD" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="班次">
              <a-select v-model:value="batchForm.shift_id" :options="shiftOptions" placeholder="请选择班次" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="岗位">
              <a-select v-model:value="batchForm.post_id" :options="postOptions" allow-clear placeholder="请选择岗位" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="排班人员（可多选）" required>
              <a-select v-model:value="batchForm.person_ids" mode="multiple" :options="personOptions" placeholder="请选择人员" />
            </a-form-item>
          </a-col>
        </a-row>
        <div class="batch-tip">已排过班的人员日期自动跳过，不会覆盖</div>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { message, Modal } from "ant-design-vue";
import { AppstoreOutlined, PlusOutlined } from "@ant-design/icons-vue";
import { computed, onMounted, reactive, ref } from "vue";
import { useRequestList } from "@/hooks/useRequestList";
import http from "@/utils/http";
import ScheduleCalendar from "./Calendar.vue";

const mode = ref<"calendar" | "list">("calendar");
const year = ref(new Date().getFullYear());
const month = ref(new Date().getMonth() + 1);
const monthStr = computed(() => `${year.value}-${String(month.value).padStart(2, "0")}`);

// ============ 日历 ============
const calendarData = ref<Record<string, any[]>>({});
const shifts = ref<any[]>([]);
async function loadCalendar() {
  calendarData.value = (await http.get("/schedule/calendar", { params: { month: monthStr.value } })) as any;
}
function onMonthChange(y: number, m: number) {
  let ny = y;
  let nm = m;
  if (nm < 1) { ny--; nm = 12; }
  if (nm > 12) { ny++; nm = 1; }
  year.value = ny;
  month.value = nm;
  loadCalendar();
}

// ============ 下拉数据 ============
const personOptions = ref<any[]>([]);
const orgOptions = ref<any[]>([]);
const orgPortMap = ref<Record<number, string>>({});
const shiftOptions = ref<any[]>([]);
const postOptions = ref<any[]>([]);

async function loadOptions() {
  const [persons, orgs, sh, po]: any[] = await Promise.all([
    http.get("/schedule/scheduleStaff"),
    http.get("/schedule/orgs"),
    http.get("/schedule/shifts"),
    http.get("/schedule/posts")
  ]);
  personOptions.value = (persons || []).map((p: any) => ({ label: p.name, value: p.id }));
  orgOptions.value = (orgs || []).map((o: any) => ({ label: o.name, value: o.id }));
  (orgs || []).forEach((o: any) => (orgPortMap.value[o.id] = o.port_code));
  shifts.value = sh || [];
  shiftOptions.value = (sh || []).map((s: any) => ({ label: `${s.name}(${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)})`, value: s.id }));
  postOptions.value = (po || []).map((p: any) => ({ label: p.name, value: p.id }));
}

// ============ 列表视图 ============
const query = reactive<any>({ person_name: "", month: undefined });
const queryMonth = computed({
  get: () => query.month,
  set: (v: any) => (query.month = v)
});
const { data, loading, pagination, onQuery, refresh } = useRequestList(
  (params: any) => http.get("/schedule/page", { params }) as any
);
function onSearch() { onQuery({ ...query }); }
function onReset() { query.person_name = ""; query.month = undefined; onQuery({}); }
function onTableChange(pag: any) { pagination.current = pag.current; pagination.pageSize = pag.pageSize; refresh(); }

const statusColor = (s: string) => ({ draft: "default", pending: "orange", approved: "green", rejected: "red" } as any)[s] || "default";
const statusText = (s: string) => ({ draft: "草稿", pending: "待审核", approved: "已通过", rejected: "不通过" } as any)[s] || s || "-";

const columns = [
  { title: "日期", dataIndex: "sch_date", key: "sch_date", width: 110 },
  { title: "人员", dataIndex: "person_name", key: "person_name", width: 100 },
  { title: "机构", dataIndex: "org_name", key: "org_name", width: 140 },
  { title: "班次", dataIndex: "shift_name", key: "shift_name", width: 90 },
  { title: "岗位", dataIndex: "post_name", key: "post_name", width: 110 },
  { title: "状态", key: "status", width: 90 },
  { title: "操作", key: "action", width: 130, fixed: "right" }
];

// ============ 新增/编辑 ============
const selectedIds = ref<number[]>([]);
const visible = ref(false);
const form = reactive<any>({});

function openAdd(date: string | null) {
  selectedIds.value = [];
  Object.assign(form, {
    id: null,
    sch_date: date || `${monthStr.value}-01`,
    person_id: undefined,
    org_id: undefined,
    shift_id: shifts.value[0]?.id,
    post_id: undefined
  });
  visible.value = true;
}
function openEdit(record: any) {
  Object.assign(form, { ...record });
  visible.value = true;
}
function openEditFromCalendar(item: any) {
  openEdit(item);
}
async function onSave() {
  if (!form.sch_date || !form.person_id) return message.warning("请选择日期和人员");
  if (form.id) {
    await http.put("/schedule", { ...form });
    message.success("修改成功");
  } else {
    await http.post("/schedule", { ...form });
    message.success("新增成功（草稿状态）");
  }
  visible.value = false;
  loadCalendar();
  refresh();
}
function onDelete(record: any) {
  Modal.confirm({
    title: "删除确认",
    content: `确认删除「${record.person_name} ${record.sch_date}」的排班？`,
    onOk: async () => {
      await http.delete(`/schedule/${record.id}`);
      message.success("删除成功");
      refresh();
    }
  });
}

// ============ 批量排班 ============
const batchVisible = ref(false);
const batchForm = reactive<any>({});
function openBatch() {
  Object.assign(batchForm, {
    start_date: `${monthStr.value}-01`,
    end_date: `${monthStr.value}-15`,
    shift_id: shifts.value[0]?.id,
    post_id: undefined,
    person_ids: []
  });
  batchVisible.value = true;
}
async function onBatchSave() {
  if (!batchForm.start_date || !batchForm.end_date || !batchForm.person_ids?.length) {
    return message.warning("请选择日期区间和人员");
  }
  const res: any = await http.post("/schedule/batchSchedule", { ...batchForm });
  message.success(`批量排班完成，共新增 ${res.count} 条`);
  batchVisible.value = false;
  loadCalendar();
  refresh();
}

// ============ 提审 ============
async function onSubmitAudit() {
  Modal.confirm({
    title: "提交审核",
    content: `确认将勾选的 ${selectedIds.value.length} 条草稿排班提交审核？`,
    onOk: async () => {
      await http.put("/schedule/submitAudit", { ids: selectedIds.value });
      message.success("已提交审核");
      selectedIds.value = [];
      refresh();
    }
  });
}

onMounted(async () => {
  await loadOptions();
  loadCalendar();
  onQuery({});
});
</script>

<style scoped lang="scss">
.schedule-manage {
  height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
  // ListLayout 在本页嵌套于工具条之下：不用视口固定高，改由父容器 flex 分配
  :deep(.d-list-layout) {
    height: auto;
    flex: 1;
    min-height: 0;
  }
  .sm-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    background: #fff;
    border-radius: 6px;
    padding: 8px 12px;
  }
  .sm-calendar {
    flex: 1;
    min-height: 0;
  }
  .query-form :deep(.ant-form-item) { margin-right: 12px; margin-bottom: 8px; }
  .batch-tip {
    color: #9aa4b1;
    font-size: 12px;
  }
}
.text-danger { color: #e5484d; cursor: pointer; }
</style>
