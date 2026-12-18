<template>
  <ScreenLayout title="发送报告 / 短信提醒" :show-select="false">
    <div class="si-body">
      <!-- 左：短信提醒 -->
      <div class="si-panel">
        <PanelBox title="短信提醒">
          <a-form layout="vertical" class="si-form">
            <a-form-item label="接收企业">
              <a-select v-model:value="smsForm.companies" mode="multiple" :options="companyOptions" placeholder="选择接收企业" />
            </a-form-item>
            <a-form-item label="口岸">
              <a-select v-model:value="smsForm.organization" :options="portOptions" placeholder="关联口岸" allow-clear />
            </a-form-item>
            <a-form-item label="短信内容" required>
              <a-textarea v-model:value="smsForm.content" :rows="4" placeholder="如：当前口岸通行顺畅，建议错峰报关" />
            </a-form-item>
            <a-button type="primary" block :loading="smsSending" @click="sendSms">
              <mail-outlined /> 发送短信
            </a-button>
          </a-form>
        </PanelBox>
      </div>

      <!-- 右：发送记录 -->
      <div class="si-panel">
        <PanelBox title="发送记录">
          <a-table
            :columns="columns"
            :data-source="records"
            :loading="loading"
            :pagination="{ ...pag, size: 'small', showTotal: (t: number) => `共 ${t} 条` }"
            size="small"
            :scroll="{ y: 400 }"
            @change="onPage"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'dispatch_type'">
                <a-tag :color="{ SMS: 'blue', NOTICE: 'cyan', VIDEO: 'gold', WARN: 'red' }[record.dispatch_type]">
                  {{ { SMS: "短信", NOTICE: "通知", VIDEO: "视频", WARN: "预警" }[record.dispatch_type] || record.dispatch_type }}
                </a-tag>
              </template>
              <template v-else-if="column.key === 'action'">
                <a class="text-danger" @click="onDelete(record)">删除</a>
              </template>
            </template>
          </a-table>
        </PanelBox>
      </div>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { MailOutlined } from "@ant-design/icons-vue";
import { message, Modal } from "ant-design-vue";
import { onMounted, reactive, ref } from "vue";
import { usePolling } from "@/hooks/usePolling";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";

const smsForm = reactive<any>({ companies: [], organization: undefined, content: "" });
const companyOptions = ref<any[]>([]);
const portOptions = ref<any[]>([]);
const smsSending = ref(false);
const records = ref<any[]>([]);
const loading = ref(false);
const pag = { current: 1, pageSize: 10, total: 0 };

async function loadRecords() {
  loading.value = true;
  try {
    const res: any = await http.get("/dispatchRecord/page", {
      params: { page: pag.current, size: pag.pageSize }
    });
    records.value = res?.content || [];
    pag.total = Number(res?.count || 0);
  } finally {
    loading.value = false;
  }
}
usePolling(loadRecords, 60);

function onPage(p: any) {
  pag.current = p.current;
  pag.pageSize = p.pageSize;
  loadRecords();
}

async function sendSms() {
  if (!smsForm.content) return message.warning("请填写短信内容");
  smsSending.value = true;
  try {
    const res: any = await http.post("/sms/send", {
      organization: smsForm.organization,
      name: smsForm.companies.join("、"),
      mobiles: smsForm.companies.map(() => "13900000000"),
      content: smsForm.content
    });
    message.success(`短信已发送至 ${res.sent} 个号码`);
    smsForm.content = "";
    loadRecords();
  } finally {
    smsSending.value = false;
  }
}

function onDelete(record: any) {
  Modal.confirm({
    title: "删除确认",
    content: "确认删除该条发送记录？",
    onOk: async () => {
      await http.delete(`/dispatchRecord/${record.id}`);
      message.success("删除成功");
      loadRecords();
    }
  });
}

const columns = [
  { title: "类型", key: "dispatch_type", width: 80 },
  { title: "内容", dataIndex: "dispatch_content", key: "dispatch_content", ellipsis: true },
  { title: "发送方", dataIndex: "sender_type", key: "sender_type", width: 90,
    // 只认 USER；缺失显示 "-"（原来 undefined 会错显示成"系统"）
    customRender: ({ text }: any) => (!text ? "-" : text === "USER" ? "人工" : "系统") },
  { title: "时间", dataIndex: "dispatch_time", key: "dispatch_time", width: 160 },
  { title: "操作", key: "action", width: 70 }
];

onMounted(async () => {
  const [companies, ports]: any[] = await Promise.all([
    http.get("/company/list"),
    http.get("/port/listByType", { params: { portType: "" } })
  ]);
  companyOptions.value = (companies || []).map((c: any) => ({ label: `${c.name}（${c.phone}）`, value: c.name }));
  portOptions.value = (ports || []).map((p: any) => ({ label: p.portName, value: p.portNo }));
});
</script>

<style scoped lang="scss">
.si-body {
  height: 100%;
  display: flex;
  gap: 12px;
  .si-panel {
    flex: 1;
    min-width: 0;
    .si-form { padding: 4px 6px; }
  }
  .text-danger { color: #e5484d; cursor: pointer; }
}
</style>
