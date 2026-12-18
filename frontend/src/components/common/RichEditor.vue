<template>
  <div class="rich-editor">
    <div class="re-toolbar">
      <button v-for="btn in buttons" :key="btn.cmd" type="button"
        :title="btn.title" @mousedown.prevent @click="exec(btn)">
        <component :is="btn.icon" v-if="btn.icon" />
        <span v-else>{{ btn.label }}</span>
      </button>
      <input type="color" v-model="color" @input="execColor" title="文字颜色" />
    </div>
    <div
      ref="editorRef"
      class="re-content"
      contenteditable="true"
      @input="onInput"
      :data-placeholder="placeholder"
    ></div>
  </div>
</template>

<script setup lang="ts">
// 轻量富文本编辑器（contenteditable + execCommand）：替代 Tinymce，零外部资产
import {
  BoldOutlined,
  ItalicOutlined,
  OrderedListOutlined,
  StrikethroughOutlined,
  UnderlineOutlined,
  UnorderedListOutlined
} from "@ant-design/icons-vue";
import { onMounted, ref } from "vue";

const props = defineProps<{
  modelValue?: string;
  placeholder?: string;
}>();

const emit = defineEmits(["update:modelValue"]);
const editorRef = ref<HTMLDivElement>();
const color = ref("#333333");

const buttons = [
  { cmd: "bold", icon: BoldOutlined, title: "加粗" },
  { cmd: "italic", icon: ItalicOutlined, title: "斜体" },
  { cmd: "underline", icon: UnderlineOutlined, title: "下划线" },
  { cmd: "strikeThrough", icon: StrikethroughOutlined, title: "删除线" },
  { cmd: "insertUnorderedList", icon: UnorderedListOutlined, title: "无序列表" },
  { cmd: "insertOrderedList", icon: OrderedListOutlined, title: "有序列表" },
  { cmd: "justifyLeft", label: "⇤", title: "左对齐" },
  { cmd: "justifyCenter", label: "≡", title: "居中" }
];

function exec(btn: any) {
  document.execCommand(btn.cmd, false);
  editorRef.value?.focus();
  onInput();
}
function execColor() {
  document.execCommand("foreColor", false, color.value);
  editorRef.value?.focus();
  onInput();
}

function onInput() {
  emit("update:modelValue", editorRef.value?.innerHTML || "");
}

onMounted(() => {
  if (editorRef.value && props.modelValue) {
    editorRef.value.innerHTML = props.modelValue;
  }
});

defineExpose({
  setContent(html: string) {
    if (editorRef.value) editorRef.value.innerHTML = html;
    emit("update:modelValue", html);
  }
});
</script>

<style scoped lang="scss">
.rich-editor {
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  overflow: hidden;
  &:focus-within { border-color: #00599c; }
  .re-toolbar {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 6px;
    background: #f5f7fb;
    border-bottom: 1px solid #e8ecf1;
    button {
      min-width: 28px;
      height: 26px;
      border: none;
      background: transparent;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      color: #515a6e;
      display: flex;
      align-items: center;
      justify-content: center;
      &:hover { background: rgba(0, 89, 156, 0.1); color: #00599c; }
    }
    input[type="color"] {
      width: 26px;
      height: 26px;
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 0;
    }
  }
  .re-content {
    min-height: 220px;
    max-height: 320px;
    overflow-y: auto;
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.8;
    outline: none;
    background: #fff; // 白底深字：组件可能嵌在深色大屏页面里，透明底会看不清
    color: #1f2d3d;
    caret-color: #00599c;
    &:empty:before {
      content: attr(data-placeholder);
      color: #c3cbd4;
    }
  }
}
</style>
