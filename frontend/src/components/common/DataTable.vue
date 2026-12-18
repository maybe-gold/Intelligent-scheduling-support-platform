<template>
  <a-table
    :columns="wrappedColumns"
    :data-source="data"
    :loading="loading"
    :pagination="pagination"
    :scroll="scroll"
    :locale="{ emptyText }"
    row-key="id"
    size="middle"
    @change="onChange"
  >
    <template v-for="(_, name) in $slots" #[name]="scope">
      <slot :name="name" v-bind="scope" />
    </template>
  </a-table>
</template>

<script setup lang="ts">
// 通用表格：config 驱动列 + 透传具名插槽（action 等）
// 空值兜底：没有 customRender 的列自动注入 dash()——缺失字段显示 "-" 而非空白；
// 已有 customRender 的列不动；#bodyCell 插槽优先级高于 customRender（antd-vue 源码确认），
// 所以用插槽自定义单元格的视图不受影响
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { dash } from "@/utils/format";

const props = defineProps<{
  columns: any[];
  data: any[];
  loading?: boolean;
  pagination?: any;
  scroll?: any;
  emptyText?: string; // 空表提示文案：默认取 i18n common.noData，个别页可传 prop 覆盖
}>();

const { t } = useI18n();
const emptyText = computed(() => props.emptyText ?? t("common.noData"));

// 有 customRender 的列保持原样；其余注入 dash 兜底（customRender 只在
// bodyCell 插槽渲染为空时才生效，因此对插槽列无副作用）
const wrappedColumns = computed(() =>
  props.columns.map((c) =>
    c.customRender ? c : { ...c, customRender: ({ text }: any) => dash(text) }
  )
);

const emit = defineEmits(["change"]);
function onChange(pag: any, filters: any, sorter: any) {
  emit("change", pag, filters, sorter);
}
</script>
