<template>
  <!-- 国门大屏四类调度弹窗：任务下发 / 短信提醒 / 视频调度会商 / 一键通知 -->
  <a-modal v-model:visible="taskVisible" title="调度任务下发" @ok="doSendTask">
    <a-form layout="vertical">
      <a-form-item label="任务标题" required><a-input v-model:value="taskForm.title" placeholder="请输入任务标题" /></a-form-item>
      <a-form-item label="责任部门">
        <a-select v-model:value="taskForm.dept" :options="DEPT_OPTIONS" placeholder="请选择责任部门" />
      </a-form-item>
      <a-form-item label="任务内容"><a-textarea v-model:value="taskForm.content" :rows="3" placeholder="请输入任务内容" /></a-form-item>
    </a-form>
  </a-modal>

  <a-modal v-model:visible="smsVisible" title="发送短信提醒" @ok="doSendSms">
    <a-form layout="vertical">
      <a-form-item label="接收企业">
        <a-select v-model:value="smsForm.companies" mode="multiple" :options="companyOptions" placeholder="请选择接收企业" />
      </a-form-item>
      <a-form-item label="短信内容" required><a-textarea v-model:value="smsForm.content" :rows="3" placeholder="请输入短信内容" /></a-form-item>
    </a-form>
  </a-modal>

  <a-modal v-model:visible="videoVisible" title="发起视频调度" width="720px" :footer="null">
    <MeetingRoom :room="'SPD-GW-' + portCode" :topic="`${portName}视频调度会商`" />
  </a-modal>

  <a-modal v-model:visible="lineVisible" title="一键通知 / 通关优化建议" @ok="doSendLine">
    <a-form layout="vertical">
      <a-form-item label="通知内容" required><a-textarea v-model:value="lineContent" :rows="4" placeholder="请输入通知内容" /></a-form-item>
    </a-form>
  </a-modal>
</template>

<script setup lang="ts">
// 四类调度下发闭环：每类弹窗打开 → 编辑 → 提交落库（task/sms/dispatchRecord）
import { message } from "ant-design-vue";
import { onMounted, ref } from "vue";
import MeetingRoom from "@/components/screen/MeetingRoom.vue";
import http from "@/utils/http";

const props = defineProps<{
  portCode: string;
  portName: string;
  /** 当前口岸预约车辆数（一键通知文案用） */
  appointCount: number;
}>();

const DEPT_OPTIONS = ["通关管理处", "装备保障处", "预警监测处"].map((v) => ({
  label: v,
  value: v
}));

const taskVisible = ref(false);
const taskForm = ref<any>({});
const smsVisible = ref(false);
const smsForm = ref<any>({});
const videoVisible = ref(false);
const lineVisible = ref(false);
const lineContent = ref("");
const companyOptions = ref<{ label: string; value: string }[]>([]);

onMounted(async () => {
  try {
    const list: any = await http.get("/company/list");
    companyOptions.value = (list || []).map((c: any) => ({ label: c.name, value: c.name }));
  } catch (e) {
    /* 企业列表失败不阻断弹窗 */
  }
});

function openTask() {
  taskForm.value = { title: `【${props.portName}】现场调度任务`, dept: "通关管理处", content: "" };
  taskVisible.value = true;
}

async function doSendTask() {
  await http.post("/task", { ...taskForm.value, port_code: props.portCode, task_type: "应急调度" });
  message.success("任务已下发");
  taskVisible.value = false;
}

function openSms() {
  smsForm.value = { companies: [], content: `${props.portName}口岸当前通行顺畅，建议错峰报关。` };
  smsVisible.value = true;
}

async function doSendSms() {
  await http.post("/sms/send", {
    organization: props.portCode,
    name: smsForm.value.companies.join("、"),
    mobiles: smsForm.value.companies.map(() => "13900000000"),
    content: smsForm.value.content
  });
  message.success("短信已发送");
  smsVisible.value = false;
}

function openVideo() {
  videoVisible.value = true;
}

function openLine() {
  lineContent.value =
    `${props.portName}口岸通关优化建议：当前预约车辆约 ${props.appointCount} 辆，` +
    "建议企业错峰报关，减少场站等候时间。";
  lineVisible.value = true;
}

async function doSendLine() {
  await http.post("/dispatchRecord", { type: "NOTICE", content: `【一键通知】${lineContent.value}` });
  message.success("通知已下发");
  lineVisible.value = false;
}

defineExpose({ openTask, openSms, openVideo, openLine });
</script>
