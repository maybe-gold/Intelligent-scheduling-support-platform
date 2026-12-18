<template>
  <div class="lc-designer-page">
    <!-- 顶部工具条 -->
    <div class="lc-toolbar">
      <span class="lc-brand">
        <apartment-outlined /> {{ t("lowcode.designerBrand") }}
      </span>
      <a-radio-group v-model:value="mode" size="small" button-style="solid">
        <a-radio-button value="form">{{ t("lowcode.formMode") }}</a-radio-button>
        <a-radio-button value="screen">{{ t("lowcode.screenMode") }}</a-radio-button>
      </a-radio-group>
      <a-input v-model:value="pageName" :placeholder="t('lowcode.namePlaceholder')" class="lc-name" />
      <a-button @click="jsonOpen = true"><code-outlined /> {{ t("lowcode.viewJson") }}</a-button>
      <a-button type="primary" :loading="saving" @click="save"><save-outlined /> {{ t("common.save") }}</a-button>
    </div>

    <!-- 双设计器宿主（v-show 保持各自状态） -->
    <FormDesigner v-show="mode === 'form'" ref="formRef" v-model:name="pageName" />
    <ScreenDesigner v-show="mode === 'screen'" ref="screenRef" v-model:name="pageName" />

    <!-- JSON 预览抽屉 -->
    <a-drawer v-model:visible="jsonOpen" :title="t('lowcode.schemaJsonTitle')" width="480">
      <pre class="json-pre">{{ schemaJson }}</pre>
    </a-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { message } from "ant-design-vue";
import { useI18n } from "vue-i18n";
import {
  ApartmentOutlined,
  CodeOutlined,
  SaveOutlined
} from "@ant-design/icons-vue";
import http from "@/utils/http";
import FormDesigner from "@/components/lowcode/FormDesigner.vue";
import ScreenDesigner from "@/components/lowcode/ScreenDesigner.vue";

const { t } = useI18n();
const route = useRoute();

const mode = ref<"form" | "screen">("form");
const pageName = ref("");
const jsonOpen = ref(false);
const saving = ref(false);
const editingId = ref("");

const formRef = ref<any>(null);
const screenRef = ref<any>(null);

const currentSchema = computed(() =>
  mode.value === "screen" ? screenRef.value?.getSchema() : formRef.value?.getSchema()
);

const schemaJson = computed(() => JSON.stringify(currentSchema.value, null, 2));

async function save() {
  // 编辑中切到另一模式：保存会用当前模式的空/旧内容覆盖原作品，直接拦截
  if (editingId.value && mode.value !== loadedMode.value) {
    message.warning(
      t(loadedMode.value === "screen" ? "lowcode.modeMismatchScreen" : "lowcode.modeMismatchForm")
    );
    return;
  }
  const schema = currentSchema.value;
  const empty = mode.value === "form" ? !schema.fields?.length : !schema.items?.length;
  if (empty) {
    message.warning(mode.value === "form" ? t("lowcode.emptyFields") : t("lowcode.emptyWidgets"));
    return;
  }
  saving.value = true;
  try {
    const payload = { name: pageName.value, schema };
    if (editingId.value) {
      await http.put(`/lowcode/forms/${editingId.value}`, payload);
    } else {
      const res: any = await http.post("/lowcode/forms", payload);
      editingId.value = res.id;
      // 新建成功后同步 loadedMode，否则上方模式拦截用的还是进入页面时的旧值，
      // 会错误拦截后续保存（或反向放行跨模式覆盖）
      loadedMode.value = mode.value;
    }
    message.success(
      mode.value === "screen" ? t("lowcode.saveOkScreen") : t("lowcode.saveOkForm")
    );
  } catch {
    message.error(t("lowcode.saveFail"));
  } finally {
    saving.value = false;
  }
}

// 路由 query 加载已有表单/大屏。
// 注意：内容区是 keep-alive + 按路由 path 缓存，仅 query 变化时组件不重挂载，
// 所以必须 watch query.id 才能在"展示页编辑不同作品"时正确回显/重置
const loadedMode = ref<"form" | "screen">("form");

async function loadById(id: string) {
  editingId.value = id;
  try {
    const res: any = await http.get(`/lowcode/forms/${id}`);
    pageName.value = res.name;
    const isScreen = res.schema?.mode === "screen";
    mode.value = loadedMode.value = isScreen ? "screen" : "form";
    // 设计器经 v-show 渲染，等模式切换后的下一次渲染再灌入 Schema
    setTimeout(() => {
      const target = isScreen ? screenRef.value : formRef.value;
      target?.loadSchema(res.schema);
    }, 100);
  } catch {
    message.error(t("lowcode.loadFail"));
  }
}

watch(
  // 同时监听 path：keep-alive 缓存期间 watcher 仍随全局 route 触发，
  // 离开本页（path 变化、query.id 变 undefined）时不能清空画布上的未保存草稿
  () => [route.path, route.query.id] as const,
  ([path, id]) => {
    if (path !== "/lowcode/designer") return;
    if (id && typeof id === "string") {
      // 同一 id 再次进入时保留画布上的未保存草稿，不重复加载
      if (id !== editingId.value) loadById(id);
    } else {
      // 菜单进入（无 id）：重置为新建
      editingId.value = "";
      pageName.value = "";
      formRef.value?.loadSchema({ fields: [] });
      screenRef.value?.loadSchema({ items: [] });
      loadedMode.value = mode.value;
    }
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
.lc-designer-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.lc-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  padding: 10px 14px;
  .lc-brand {
    font-weight: 600;
    color: #16283c;
    letter-spacing: 1px;
    margin-right: 6px;
  }
  .lc-name {
    width: 240px;
  }
}
.json-pre {
  font-size: 12px;
  line-height: 1.7;
  color: #333;
  background: #f6f8fa;
  padding: 12px;
  border-radius: 6px;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
