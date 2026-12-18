<template>
  <ListLayout>
    <template #table>
      <div class="cmd-page">
        <!-- 会议模拟区 -->
        <div class="cmd-meeting">
          <MeetingRoom :room="activeRoom" :topic="activeTopic" />
        </div>
        <!-- 会议列表 -->
        <div class="cmd-list">
          <PanelBox title="会议列表">
            <div class="cl-actions">
              <a-button type="primary" size="small" @click="createMeeting"><plus-outlined /> 快速会议</a-button>
              <a-button size="small" @click="createReserved"><calendar-outlined /> 预定会议</a-button>
            </div>
            <a-table
              :columns="columns"
              :data-source="meetings"
              :loading="loading"
              size="small"
              :pagination="false"
              :scroll="{ y: 320 }"
              row-key="id"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'meeting_type'">
                  <a-tag :color="record.meeting_type === 'INSTANT_MEETING' ? 'blue' : 'purple'">
                    {{ record.meeting_type === "INSTANT_MEETING" ? "快速" : "预定" }}
                  </a-tag>
                </template>
                <template v-else-if="column.key === 'action'">
                  <a class="text-blue-600" @click="joinMeeting(record)">进入</a>
                </template>
              </template>
            </a-table>
          </PanelBox>
          <PanelBox title="参会人员树">
            <a-tree :tree-data="userTree" default-expand-all :field-names="{ children: 'children', title: 'name', key: 'id' }" />
          </PanelBox>
        </div>
      </div>
    </template>
  </ListLayout>
</template>

<script setup lang="ts">
import { CalendarOutlined, PlusOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { onMounted, ref } from "vue";
import http from "@/utils/http";
import MeetingRoom from "@/components/screen/MeetingRoom.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import ListLayout from "@/components/common/ListLayout.vue";

const meetings = ref<any[]>([]);
const loading = ref(false);
const activeRoom = ref("");
const activeTopic = ref("口岸通关日常调度会商");
const userTree = ref<any[]>([]);

const columns = [
  { title: "会议号", dataIndex: "room", key: "room", width: 110 },
  { title: "主题", dataIndex: "topic", key: "topic", ellipsis: true },
  { title: "类型", key: "meeting_type", width: 70 },
  { title: "开始时间", dataIndex: "start_time", key: "start_time", width: 150 },
  { title: "操作", key: "action", width: 60 }
];

async function load() {
  loading.value = true;
  try {
    meetings.value = (await http.get("/meeting/upcoming")) as any;
  } finally {
    loading.value = false;
  }
}

async function createMeeting() {
  const res: any = await http.post("/meeting", { topic: "快速调度会商", meeting_type: "INSTANT_MEETING" });
  message.success(`快速会议已创建：${res.room}`);
  activeRoom.value = res.room;
  activeTopic.value = "快速调度会商";
  load();
}
async function createReserved() {
  const res: any = await http.post("/meeting", {
    topic: "预定：明日通关协调会",
    meeting_type: "RESERVATION_MEETING",
    start_time: new Date(Date.now() + 86400000).toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-"),
    duration: 60
  });
  message.success(`会议已预定：${res.room}`);
  load();
}
function joinMeeting(record: any) {
  activeRoom.value = record.room;
  activeTopic.value = record.topic;
  message.success(`已加入会议 ${record.room}`);
}

onMounted(async () => {
  load();
  const tree: any = await http.get("/user/deptUserTree");
  userTree.value = tree || [];
});
</script>

<style scoped lang="scss">
.cmd-page {
  height: 100%;
  display: flex;
  gap: 12px;
  .cmd-meeting { flex: 1.5; min-width: 0; }
  .cmd-list {
    width: 380px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    .cl-actions { display: flex; gap: 8px; margin-bottom: 8px; }
  }
  .text-blue-600 { color: #00599c; cursor: pointer; }
}
</style>
