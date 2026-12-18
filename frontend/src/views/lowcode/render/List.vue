<template>
  <div class="lc-render">
    <!-- 左栏 作品列表 -->
    <div class="lr-list">
      <div class="lr-panel-title">{{ t("lowcode.published") }}</div>
      <a-radio-group v-model:value="modeFilter" size="small" class="lr-filter">
        <a-radio-button value="all">{{ t("common.all") }}</a-radio-button>
        <a-radio-button value="form">{{ t("common.form") }}</a-radio-button>
        <a-radio-button value="screen">{{ t("common.screen") }}</a-radio-button>
      </a-radio-group>
      <a-spin :spinning="listLoading">
        <div
          v-for="f in filteredForms"
          :key="f.id"
          class="form-card"
          :class="{ active: f.id === selectedId }"
          @click="selectForm(f.id)"
        >
          <div class="fc-name">
            <a-tag :color="f.mode === 'screen' ? 'purple' : 'blue'" class="fc-tag">
              {{ f.mode === "screen" ? t("common.screen") : t("common.form") }}
            </a-tag>
            <span class="fc-name-text">{{ f.name }}</span>
            <a-tooltip :title="t('lowcode.editInDesigner')">
              <a-button
                type="link"
                size="small"
                class="fc-edit"
                @click.stop="editForm(f.id)"
              >
                <edit-outlined />
              </a-button>
            </a-tooltip>
          </div>
          <div class="fc-time">{{ f.update_time }}</div>
        </div>
        <a-empty
          v-if="!filteredForms.length && !listLoading"
          :description="t('lowcode.emptyWorks')"
        />
      </a-spin>
    </div>

    <!-- 右栏 渲染区 -->
    <div class="lr-stage">
      <!-- 大屏渲染：1920×1080 设计稿等比缩放，深色底 -->
      <div v-if="isScreen" ref="screenOuterRef" class="screen-render">
        <div class="sr-canvas" :style="screenStyle">
          <div
            v-for="it in screenItems"
            :key="it.key"
            class="sr-item"
            :style="{ left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px' }"
          >
            <ScreenItemCard :item="it" />
          </div>
        </div>
      </div>

      <!-- 表单渲染：动态表单 -->
      <template v-else>
        <a-form v-if="formDetail" layout="vertical" class="render-form">
          <a-row :gutter="16">
            <a-col v-for="f in formDetail.schema?.fields || []" :key="f.key" :span="f.span || 24">
              <a-form-item :label="f.label" :required="f.required" :name="f.key">
                <SchemaField
                :field="f"
                v-model="formState[f.key]"
                :disabled="submitted"
              />
              </a-form-item>
            </a-col>
          </a-row>
          <div class="rf-actions">
            <a-button type="primary" :loading="submitting" @click="onSubmit">
              {{ submitted ? t("lowcode.submitted") : t("common.submit") }}
            </a-button>
            <a-button v-if="submitted" @click="resetForm">{{ t("lowcode.refill") }}</a-button>
            <a-button type="link" @click="recordsOpen = true">{{ t("lowcode.viewRecords") }}</a-button>
          </div>
        </a-form>
      </template>
      <a-empty v-if="!formDetail && !isScreen" :description="t('lowcode.pickToRender')" class="lr-empty" />

      <!-- 提交记录抽屉 -->
      <a-drawer v-model:visible="recordsOpen" :title="t('lowcode.recordsTitle')" width="520">
        <a-spin :spinning="recordsLoading">
          <div v-for="r in submissions" :key="r.id" class="record-item">
            <div class="ri-time">{{ r.create_time }}</div>
            <pre class="ri-json">{{ JSON.stringify(r.data, null, 2) }}</pre>
          </div>
          <a-empty v-if="!submissions.length" :description="t('lowcode.noRecords')" />
        </a-spin>
      </a-drawer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { message } from "ant-design-vue";
import { computed, onMounted, reactive, ref, onBeforeUnmount, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { EditOutlined } from "@ant-design/icons-vue";
import http from "@/utils/http";
import ScreenItemCard from "@/components/lowcode/ScreenItemCard.vue";
import SchemaField from "@/components/lowcode/SchemaField.vue";

const { t } = useI18n();
const router = useRouter();

/** 跳转设计器编辑该作品（设计器按 ?id= 加载已有 Schema） */
function editForm(id: number) {
  router.push({ path: "/lowcode/designer", query: { id: String(id) } });
}

// ---------- 作品列表 ----------
const forms = ref<any[]>([]);
const listLoading = ref(false);
const modeFilter = ref("all");
const selectedId = ref<number>(0);
const formDetail = ref<any>(null);

const filteredForms = computed(() =>
  modeFilter.value === "all"
    ? forms.value
    : forms.value.filter((f) => f.mode === modeFilter.value)
);

async function loadForms() {
  listLoading.value = true;
  try {
    forms.value = (await http.get("/lowcode/forms")) as any[];
    if (forms.value.length && !selectedId.value) selectForm(forms.value[0].id);
  } finally {
    listLoading.value = false;
  }
}

const isScreen = computed(() => formDetail.value?.schema?.mode === "screen");

async function selectForm(id: number) {
  selectedId.value = id;
  submitted.value = false;
  const res: any = await http.get(`/lowcode/forms/${id}`);
  formDetail.value = res;
  if (res.schema?.mode !== "screen") initFormState(res.schema);
}

// ---------- 大屏渲染（1920×1080 设计稿等比缩放） ----------
const screenOuterRef = ref<HTMLDivElement>();
const scale = ref(1);
let ro: ResizeObserver | null = null;

function updateScale() {
  const el = screenOuterRef.value;
  if (!el) return;
  scale.value = Math.min(el.clientWidth / 1920, el.clientHeight / 1080);
}

const screenStyle = computed(() => ({
  width: "1920px",
  height: "1080px",
  transform: `translate(-50%, -50%) scale(${scale.value})`,
  transformOrigin: "center center",
  position: "absolute" as const,
  left: "50%",
  top: "50%"
}));

const screenItems = computed(() => formDetail.value?.schema?.items || []);

// ---------- 动态表单状态 ----------
const formState = reactive<Record<string, any>>({});
const submitted = ref(false);
const submitting = ref(false);

function initFormState(schema: any) {
  Object.keys(formState).forEach((k) => delete formState[k]);
  for (const f of schema?.fields || []) {
    if (f.defaultValue !== undefined && f.defaultValue !== null) {
      formState[f.key] = f.defaultValue;
    } else if (f.type === "checkbox") {
      formState[f.key] = [];
    } else if (f.type === "switch") {
      formState[f.key] = false;
    }
  }
}

// ---------- 提交 ----------
async function onSubmit() {
  const fields = formDetail.value?.schema?.fields || [];
  for (const f of fields) {
    if (f.required) {
      const v = formState[f.key];
      const empty =
        v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
      if (empty) {
        message.warning(t("lowcode.fieldRequired", { field: f.label }));
        return;
      }
    }
  }
  submitting.value = true;
  try {
    await http.post(`/lowcode/forms/${selectedId.value}/submit`, {
      data: { ...formState }
    });
    submitted.value = true;
    message.success(t("lowcode.submitOk"));
    loadRecords();
  } catch {
    message.error(t("lowcode.submitFail"));
  } finally {
    submitting.value = false;
  }
}

function resetForm() {
  submitted.value = false;
  initFormState(formDetail.value?.schema);
}

// ---------- 提交记录 ----------
const recordsOpen = ref(false);
const recordsLoading = ref(false);
const submissions = ref<any[]>([]);

async function loadRecords() {
  if (!selectedId.value) return;
  recordsLoading.value = true;
  try {
    submissions.value = (await http.get(
      `/lowcode/forms/${selectedId.value}/submissions`
    )) as any[];
  } finally {
    recordsLoading.value = false;
  }
}

onMounted(() => {
  loadForms();
  ro = new ResizeObserver(updateScale);
});

// 切到大屏分支后观察容器尺寸
watch(isScreen, async (v) => {
  if (v) {
    await new Promise((r) => setTimeout(r, 50));
    updateScale();
    const el = screenOuterRef.value;
    if (el && ro) {
      ro.disconnect();
      ro.observe(el);
      updateScale();
    }
  }
});

onBeforeUnmount(() => ro?.disconnect());
</script>

<style scoped lang="scss">
.lc-render {
  height: 100%;
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 12px;
}
.lr-list {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  padding: 12px;
  overflow-y: auto;
  .lr-panel-title {
    font-size: 13px;
    color: #00599c;
    letter-spacing: 1px;
    margin-bottom: 10px;
  }
  .lr-filter {
    margin-bottom: 10px;
    display: flex;
  }
  .form-card {
    padding: 10px 12px;
    margin-bottom: 8px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.15s;
    &:hover {
      border-color: #1890ff;
      background: #f0f7ff;
    }
    &.active {
      border-color: #00599c;
      background: #f0f7ff;
      border-left: 3px solid #00599c;
    }
    .fc-name {
      color: #333;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 6px;
      .fc-tag {
        margin-right: 0;
        transform: scale(0.85);
      }
      .fc-name-text {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fc-edit {
        margin-right: -8px;
        color: #999;
        &:hover {
          color: #1890ff;
        }
      }
    }
    .fc-time {
      margin-top: 2px;
      font-size: 11px;
      color: #999;
      font-family: Consolas, monospace;
    }
  }
}
.lr-stage {
  min-height: 0;
  overflow-y: auto;
  /* 表单渲染分支：白底卡片承载；大屏分支 .screen-render 自带深色满幅样式 */
  > .render-form {
    background: #fff;
    border: 1px solid #e8e8e8;
    border-radius: 6px;
    padding: 18px 20px;
  }
  .rf-actions {
    display: flex;
    gap: 10px;
    margin-top: 8px;
  }
}
.lr-empty {
  margin-top: 20vh;
}
.record-item {
  margin-bottom: 12px;
  border-bottom: 1px dashed #e8e8e8;
  padding-bottom: 10px;
  .ri-time {
    font-size: 11px;
    color: #999;
    font-family: Consolas, monospace;
    margin-bottom: 4px;
  }
  .ri-json {
    font-size: 12px;
    color: #333;
    background: #f6f8fa;
    padding: 8px;
    border-radius: 4px;
    white-space: pre-wrap;
    word-break: break-all;
  }
}
/* 大屏渲染：深色底 + 等比缩放画布 */
.screen-render {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 6px;
  background:
    radial-gradient(120% 100% at 50% 20%, rgba(0, 90, 160, 0.2), transparent 60%),
    linear-gradient(165deg, #041a2e 0%, #03121f 100%);
  .sr-canvas {
    position: absolute;
    transform-origin: center center;
    background:
      radial-gradient(circle at 2px 2px, rgba(53, 198, 255, 0.14) 1px, transparent 1.5px) 0 0 / 32px 32px,
      linear-gradient(165deg, rgba(6, 32, 56, 0.9), rgba(4, 26, 46, 0.9));
    border: 1px solid rgba(0, 136, 240, 0.25);
  }
  .sr-item {
    position: absolute;
    overflow: hidden;
    .sr-text {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      padding: 4px 8px;
      font-size: 16px;
      color: rgba(220, 240, 255, 0.95);
      overflow: hidden;
    }
    .sr-richtext {
      width: 100%;
      height: 100%;
      padding: 8px 12px;
      font-size: 14px;
      color: rgba(220, 240, 255, 0.9);
      overflow: hidden;
      :deep(h1),
      :deep(h2),
      :deep(h3) {
        color: #35c6ff;
        margin: 0 0 6px;
      }
      :deep(p) {
        margin: 0 0 4px;
      }
    }
    .sr-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border-radius: 4px;
    }
  }
}
</style>
