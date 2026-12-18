<template>
  <ScreenLayout title="通关优化建议报送" :show-select="false">
    <div class="sr-body">
      <!-- 左：编辑区 -->
      <div class="sr-editor">
        <PanelBox title="报告编辑">
          <div class="sre-form">
            <a-form layout="vertical">
              <a-row :gutter="12">
                <a-col :span="16">
                  <a-form-item label="报告标题" required>
                    <a-input
                      v-model:value="form.title"
                      placeholder="如：星门港通关优化建议（本周）"
                    />
                  </a-form-item>
                </a-col>
                <a-col :span="8">
                  <a-form-item label="模板">
                    <a-select
                      v-model:value="selectedTemplate"
                      placeholder="选择模板快速填充"
                      :options="templateOptions"
                      allow-clear
                      @change="applyTemplate"
                    />
                  </a-form-item>
                </a-col>
              </a-row>
              <a-form-item label="接收单位">
                <a-select
                  v-model:value="form.targets"
                  mode="multiple"
                  :options="
                    [
                      '省商务厅',
                      '星枢海关',
                      '边检站',
                      '星门港办事处',
                      '货代企业协会',
                    ].map((v) => ({ label: v, value: v }))
                  "
                  placeholder="选择接收单位"
                />
              </a-form-item>
              <a-form-item label="报告正文">
                <RichEditor
                  ref="editorRef"
                  v-model="form.content"
                  placeholder="输入报告正文，可使用上方工具排版…"
                />
              </a-form-item>
            </a-form>
            <div class="sre-actions">
              <a-button @click="saveTemplate"
                ><save-outlined /> 存为模板</a-button
              >
              <a-button type="primary" :loading="sending" @click="sendReport">
                <send-outlined /> 报送
              </a-button>
            </div>
            <a-alert
              v-if="fromScreenshot"
              type="success"
              show-icon
              class="sre-shot"
              message="已加载价格波动大屏截图，可插入报告正文后一并报送"
            />
          </div>
        </PanelBox>
      </div>

      <!-- 右：速览图表（报告素材） -->
      <div class="sr-charts">
        <div class="src-panel">
          <PanelBox title="近期通关时效（素材）">
            <Chart :option="chartOption" v-if="chartOption" />
          </PanelBox>
        </div>
        <div class="src-panel">
          <PanelBox title="主口岸车辆异常（素材）">
            <div class="src-mini">
              <div class="mini-item">
                <span>超24h</span><b>{{ portWarning.over24Hours }}</b>
              </div>
              <div class="mini-item">
                <span>超48h</span><b>{{ portWarning.over48Hours }}</b>
              </div>
              <div class="mini-item">
                <span>超72h</span><b>{{ portWarning.over72Hours }}</b>
              </div>
            </div>
          </PanelBox>
        </div>
      </div>
    </div>
  </ScreenLayout>
</template>

<script setup lang="ts">
import { SaveOutlined, SendOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { screenColors } from "@/utils/chartTheme";
import http from "@/utils/http";
import ScreenLayout from "@/components/screen/ScreenLayout.vue";
import PanelBox from "@/views/voucher/manage/components/PanelBox.vue";
import Chart from "@/components/chart/Chart.vue";
import RichEditor from "@/components/common/RichEditor.vue";

const route = useRoute();
const fromScreenshot = computed(() => route.query.from === "fluctuate");

const form = ref<any>({ title: "", targets: [], content: "" });
const templates = ref<any[]>([]);
const selectedTemplate = ref(undefined as string | undefined);
const editorRef = ref<any>(null);
const sending = ref(false);
const portWarning = ref<any>({
  over24Hours: 0,
  over48Hours: 0,
  over72Hours: 0,
});
const trend = ref<any[]>([]);

const templateOptions = computed(() =>
  templates.value.map((t) => ({ label: t.title, value: String(t.id), raw: t })),
);

function applyTemplate(value: string) {
  const t = templates.value.find((x) => String(x.id) === value);
  if (t) {
    form.value.title = t.title;
    editorRef.value?.setContent(t.content || "");
  }
}

async function load() {
  try {
    const [tpl, w, c]: any[] = await Promise.all([
      http.get("/contractTemplate"),
      http.get("/stat/portWarning", { params: { port: "XSMG" } }),
      http.get("/trendAnalysis/averagePassingTime"),
    ]);
    templates.value = tpl || [];
    portWarning.value = w || {};
    trend.value = c || [];
  } catch (e) {
    /* ignore */
  }
}
load();

const chartOption = computed(() => {
  if (!trend.value.length) return null;
  return {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    grid: { left: 42, right: 12, top: 14, bottom: 22 },
    xAxis: {
      type: "category",
      data: trend.value.map((r) => r.port_code),
      axisLabel: { color: screenColors.text },
      axisLine: { lineStyle: { color: screenColors.axis } },
    },
    yAxis: {
      type: "value",
      name: "分钟",
      nameTextStyle: { color: "rgba(207,233,255,.5)" },
      splitLine: { lineStyle: { color: "rgba(0,136,240,.12)" } },
      axisLabel: { color: screenColors.text, fontSize: 10 },
    },
    series: [
      {
        type: "bar",
        data: trend.value.map((r) => r.avg_minutes),
        barWidth: 18,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: "#35c6ff" },
      },
    ],
  };
});

async function saveTemplate() {
  if (!form.value.title || !form.value.content)
    return message.warning("标题和正文不能为空");
  await http.post("/contractTemplate", {
    title: form.value.title,
    content: form.value.content,
  });
  message.success("模板已保存");
  load();
}

async function sendReport() {
  if (!form.value.title) return message.warning("请填写报告标题");
  sending.value = true;
  try {
    await http.post("/report/send", {
      title: form.value.title,
      content: form.value.content,
      targets: form.value.targets,
    });
    message.success(
      `报告已报送至 ${form.value.targets.length || "相关"} 个单位`,
    );
    form.value.title = "";
    editorRef.value?.setContent("");
  } finally {
    sending.value = false;
  }
}
</script>

<style scoped lang="scss">
.sr-body {
  height: 100%;
  display: flex;
  gap: 12px;
  .sr-editor {
    flex: 1.6;
    min-width: 0;
    background: #fff;
    .sre-form {
      padding: 4px 6px;
      overflow-y: auto;
      height: 100%;
    }
    .sre-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .sre-shot {
      margin-top: 10px;
    }
    .panel-box {
      background: none;
    }
  }
  .sr-charts {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    .src-panel {
      flex: 1;
      min-height: 0;
    }
    .src-mini {
      display: flex;
      gap: 12px;
      justify-content: space-around;
      padding: 18px 0;
      .mini-item {
        text-align: center;
        span {
          display: block;
          color: rgba(207, 233, 255, 0.55);
          font-size: 12px;
        }
        b {
          color: #ffd04b;
          font-size: 28px;
          font-family: Consolas, monospace;
        }
      }
    }
  }
}
</style>
