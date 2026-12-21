<template>
  <div ref="rootEl" class="d-list-layout">
    <div v-if="$slots.form" ref="formEl" class="dsl-form">
      <slot name="form" />
    </div>
    <div v-if="$slots.tools" ref="toolsEl" class="dsl-tools">
      <slot name="tools" />
    </div>
    <div ref="tableEl" class="dsl-table">
      <slot name="table" :height="tableHeight" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";

// 列表页三段式布局：查询区 + 工具条 + 表格（antd 内置分页固定在容器底部）。
// 表格体滚动高度 = 容器高 − 查询区 − 工具条 − 表头 − 分页（全部实测，含兜底），
// 经 #table="{ height }" 插槽 prop 下发——页面不要再各自量高度写魔法数。
// 容器 height: calc(100vh - 120px)（顶栏 + 左侧菜单实际占位），整页零滚动：
// 表头固定、表体内部滚动、分页贴底，互不遮挡。
const rootEl = ref<HTMLElement>();
const formEl = ref<HTMLElement>();
const toolsEl = ref<HTMLElement>();
const tableEl = ref<HTMLElement>();
const tableHeight = ref(400);

function measure() {
  const root = rootEl.value;
  if (!root) return;
  // clientHeight 含容器上下 padding（14px×2），须剔除，否则 scroll.y 偏大、
  // 分页器底边被 overflow:hidden 裁掉
  const cs = getComputedStyle(root);
  const padV = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const tableArea =
    root.clientHeight -
    padV -
    (formEl.value?.offsetHeight || 0) -
    (toolsEl.value?.offsetHeight || 0);
  // 表内固定开销：表头 + 分页（antd 分页 margin 16px 0 → offsetHeight + 32）
  const thead = tableEl.value?.querySelector<HTMLElement>(".ant-table-thead");
  const pager = tableEl.value?.querySelector<HTMLElement>(
    ".ant-table-pagination",
  );
  const theadH = thead?.offsetHeight || 47;
  const pagerH = pager?.offsetHeight ? pager.offsetHeight + 32 : 56;
  tableHeight.value = Math.max(120, tableArea - theadH - pagerH);
}

let ro: ResizeObserver | null = null;
onMounted(async () => {
  await nextTick();
  measure();
  if (!("ResizeObserver" in window)) return;
  ro = new ResizeObserver(() => measure());
  // root：窗口尺寸变化；form/tools：查询条件换行；wrapper：分页首次渲染/消失
  [rootEl, formEl, toolsEl, tableEl].forEach((el) => {
    if (el.value) ro!.observe(el.value);
  });
  const wrapper = tableEl.value?.querySelector(".ant-table-wrapper");
  if (wrapper) ro.observe(wrapper);
});
onBeforeUnmount(() => ro?.disconnect());
</script>

<style scoped lang="scss">
.d-list-layout {
  height: calc(100vh - 120px);
  background: #fff;
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  .dsl-form {
    padding-bottom: 4px;
    flex-shrink: 0;
  }
  .dsl-tools {
    padding: 8px 0;
    flex-shrink: 0;
  }
  .dsl-table {
    flex: 1;
    min-height: 0;
    overflow: hidden; // 表体滚动交给 scroll.y，容器内不产生页面级滚动
  }
}
</style>
