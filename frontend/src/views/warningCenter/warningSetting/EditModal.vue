<template>
  <a-modal
    v-model:visible="visible"
    :title="form.id ? `编辑预警指标 · ${form.name}` : '新增预警指标'"
    width="1000px"
    :confirm-loading="saving"
    @ok="onSave"
  >
    <div class="rule-editor">
      <!-- ① 基本信息 -->
      <div class="re-section">
        <div class="re-title">① 基本信息</div>
        <a-row :gutter="12">
          <a-col :span="8"><a-form-item label="指标编码" required><a-input v-model:value="form.code" placeholder="如 W-Over24" /></a-form-item></a-col>
          <a-col :span="10"><a-form-item label="指标名称" required><a-input v-model:value="form.name" placeholder="请输入指标名称" /></a-form-item></a-col>
          <a-col :span="6">
            <a-form-item label="默认等级">
              <a-select v-model:value="form.level" :options="[{label:'红色一级',value:'RED'},{label:'黄色二级',value:'YELLOW'}]" placeholder="请选择默认等级" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="指标范围">
              <a-select v-model:value="form.scope" :options="dictOptions('INDICATOR_SCOPE')" placeholder="请选择指标范围" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="指标类别">
              <a-select v-model:value="form.category" :options="dictOptions('INDICATOR_CATEGORY')" placeholder="请选择指标类别" />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="数据源">
              <a-select v-model:value="form.data_source" :options="dataSourceOptions" placeholder="请选择数据源" />
            </a-form-item>
          </a-col>
          <a-col :span="24"><a-form-item label="指标口径（公式说明）"><a-textarea v-model:value="form.formula" :rows="2" placeholder="说明指标的计算口径，如：放行车辆数 / 总申报数" /></a-form-item></a-col>
        </a-row>
      </div>

      <!-- ② Where 条件区 -->
      <div class="re-section">
        <div class="re-title">② 过滤条件（WHERE）</div>
        <div v-for="(cond, i) in form.conditions" :key="i" class="where-row">
          <a-select v-model:value="cond.field" style="width: 200px" :options="fieldOptions" placeholder="字段" />
          <a-select v-model:value="cond.op" style="width: 90px" :options="opOptions" placeholder="运算符" />
          <a-input v-model:value="cond.value" style="flex: 1" placeholder="值" />
          <delete-outlined class="row-del" @click="form.conditions.splice(i, 1)" />
        </div>
        <a-button size="small" type="dashed" @click="form.conditions.push({ field: null, op: '=', value: '' })">
          <plus-outlined />添加条件
        </a-button>
      </div>

      <!-- ③ 表达式区 -->
      <div class="re-section">
        <div class="re-title">③ 计算表达式</div>
        <a-textarea v-model:value="form.expr" :rows="2" placeholder="如：COUNT(over_flag>=24) BY port" />
        <div class="expr-help">
          支持聚合函数 COUNT / AVG / SUM / MAX / MIN，BY 按维度分组；字段可从右侧数据源字段中参考
        </div>
      </div>

      <!-- ④ 阈值 -->
      <div class="re-section">
        <div class="re-title">④ 触发阈值</div>
        <a-row :gutter="12">
          <a-col :span="8"><a-form-item label="红色阈值（≥）"><a-input-number v-model:value="form.red_threshold" style="width: 100%" placeholder="如 24" /></a-form-item></a-col>
          <a-col :span="8"><a-form-item label="黄色阈值（≥）"><a-input-number v-model:value="form.yellow_threshold" style="width: 100%" placeholder="如 12" /></a-form-item></a-col>
          <a-col :span="8"><a-form-item label="单位"><a-input v-model:value="form.unit" placeholder="辆 / ％ / 台" /></a-form-item></a-col>
        </a-row>
      </div>

      <!-- ⑤ 文案模板 -->
      <div class="re-section">
        <div class="re-title">⑤ 预警文案模板</div>
        <a-textarea v-model:value="form.template" :rows="2" placeholder="{port_name}口岸 等待超时{over_hours}小时车辆 {cur_value} 辆，超过阈值 {threshold}" />
        <div class="tpl-vars">
          <a-tag v-for="v in publicVars" :key="v.code" style="cursor:pointer" @click="insertVar(v.code)">
            {{ v.code }} {{ v.name }}
          </a-tag>
        </div>
      </div>

      <!-- ⑥ 试运行预览 -->
      <div class="re-section">
        <div class="re-title">⑥ 试运行</div>
        <a-button size="small" type="primary" :loading="previewLoading" @click="runPreview">
          <play-circle-outlined />试运行
        </a-button>
        <div v-if="preview" class="preview-result" :class="{ ok: preview.level === '正常', warn: preview.level === 'YELLOW', danger: preview.level === 'RED' }">
          <div class="pr-level">模拟触发等级：<b>{{ preview.level }}</b></div>
          <div class="pr-value">当前指标值：<b>{{ preview.sample_value }}</b> {{ form.unit }}</div>
          <div class="pr-detail">
            <div v-for="(row, key) in preview.detail" :key="key">
              {{ key }}：<template v-if="typeof row === 'object'"><a-tag v-for="(v, k) in row" :key="k">{{ k }}: {{ v }}</a-tag></template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { message } from "ant-design-vue";
import { DeleteOutlined, PlayCircleOutlined, PlusOutlined } from "@ant-design/icons-vue";
import { reactive, ref } from "vue";
import { useDataDicStore } from "@/store/dict";
import http from "@/utils/http";

const { getDicOptions } = useDataDicStore();
const dictOptions = (code: string) => getDicOptions(code).map((v) => ({ label: v.name, value: v.code }));

const visible = ref(false);
const saving = ref(false);
const form = reactive<any>({});

const dataSourceOptions = ref<any[]>([]);
const fieldOptions = ref<any[]>([]);
const publicVars = ref<any[]>([]);

const opOptions = [
  { label: "=", value: "=" },
  { label: ">", value: ">" },
  { label: "≥", value: ">=" },
  { label: "<", value: "<" },
  { label: "≤", value: "<=" },
  { label: "≠", value: "!=" }
];

const previewLoading = ref(false);
const preview = ref<any>(null);

function parseConditions(json: string) {
  try { return JSON.parse(json || "[]"); } catch (e) { return []; }
}

async function open(record: any) {
  preview.value = null;
  if (record) {
    Object.assign(form, { ...record, conditions: parseConditions(record.where_json) });
  } else {
    Object.assign(form, {
      id: null, code: "", name: "", scope: "宏观", category: "时效", level: "YELLOW",
      formula: "", expr: "", conditions: [], template: "",
      red_threshold: null, yellow_threshold: null, unit: "", data_source: "biz_vehicle_pass"
    });
  }
  visible.value = true;
}
defineExpose({ open });

function insertVar(code: string) {
  form.template = (form.template || "") + code;
}

async function runPreview() {
  previewLoading.value = true;
  try {
    const res: any = await http.post("/warningIndicator/expression/preview", {
      expr: form.expr,
      red_threshold: form.red_threshold,
      yellow_threshold: form.yellow_threshold
    });
    preview.value = res;
  } finally {
    previewLoading.value = false;
  }
}

async function onSave() {
  if (!form.code || !form.name) return message.warning("请填写指标编码和名称");
  saving.value = true;
  try {
    if (form.id) {
      await http.put(`/warningIndicator/${form.id}`, { ...form });
      message.success("修改成功");
    } else {
      await http.post("/warningIndicator", { ...form });
      message.success("新增成功");
    }
    visible.value = false;
    emit("saved");
  } finally {
    saving.value = false;
  }
}

const emit = defineEmits(["saved"]);

// 加载帮助数据
(async () => {
  const [ds, pv]: any[] = await Promise.all([
    http.get("/warningIndicator/dataSources"),
    http.get("/warningIndicator/publicVariables")
  ]);
  publicVars.value = pv || [];
  dataSourceOptions.value = (ds || []).map((d: any) => ({ label: `${d.name}（${d.table}）`, value: d.table }));
  fieldOptions.value = (ds || []).flatMap((d: any) =>
    d.fields.map((f: string) => ({ label: `${d.table}.${f}`, value: f }))
  );
})();
</script>

<style scoped lang="scss">
.rule-editor {
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
}
.re-section {
  border: 1px solid #e8ecf1;
  border-radius: 6px;
  padding: 12px 14px;
  margin-bottom: 12px;
  .re-title {
    font-weight: 600;
    color: #16283c;
    margin-bottom: 10px;
    padding-left: 8px;
    border-left: 3px solid #00599c;
  }
  .where-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    .row-del {
      color: #9aa4b1;
      cursor: pointer;
      &:hover { color: #e5484d; }
    }
  }
  .expr-help, .tpl-vars {
    margin-top: 8px;
    font-size: 12px;
    color: #9aa4b1;
  }
  .tpl-vars {
    .ant-tag:hover {
      color: #00599c;
      border-color: #00599c;
    }
  }
  .preview-result {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 6px;
    font-size: 13px;
    &.ok { background: rgba(82, 196, 26, 0.08); border: 1px solid rgba(82, 196, 26, 0.35); .pr-level b { color: #52c41a; } }
    &.warn { background: rgba(250, 173, 20, 0.08); border: 1px solid rgba(250, 173, 20, 0.4); .pr-level b { color: #faad14; } }
    &.danger { background: rgba(229, 72, 77, 0.08); border: 1px solid rgba(229, 72, 77, 0.4); .pr-level b { color: #e5484d; } }
    .pr-value { margin-top: 4px; }
    .pr-detail {
      margin-top: 6px;
      font-size: 12px;
      color: #515a6e;
      line-height: 2;
    }
  }
}
</style>
