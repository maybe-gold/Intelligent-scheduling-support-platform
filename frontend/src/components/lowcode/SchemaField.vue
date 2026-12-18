<template>
  <!-- 表单字段统一渲染器：8 基础类型 + 富文本 / 图片上传 / 图片裁剪 -->
  <div class="schema-field">
    <a-input
      v-if="field.type === 'input'"
      :value="textValue"
      :placeholder="field.placeholder"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    />
    <a-textarea
      v-else-if="field.type === 'textarea'"
      :value="textValue"
      :placeholder="field.placeholder"
      :rows="3"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    />
    <a-input-number
      v-else-if="field.type === 'number'"
      :value="numValue"
      :placeholder="field.placeholder"
      class="w-full"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    />
    <a-select
      v-else-if="field.type === 'select'"
      :value="textValue || undefined"
      :options="(field.options || []).map((o) => ({ label: o, value: o }))"
      :placeholder="field.placeholder || '请选择'"
      allow-clear
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    />
    <a-radio-group
      v-else-if="field.type === 'radio'"
      :value="textValue"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    >
      <a-radio v-for="o in field.options || []" :key="o" :value="o">{{ o }}</a-radio>
    </a-radio-group>
    <a-checkbox-group
      v-else-if="field.type === 'checkbox'"
      :value="arrValue"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    >
      <a-checkbox v-for="o in field.options || []" :key="o" :value="o">{{ o }}</a-checkbox>
    </a-checkbox-group>
    <a-date-picker
      v-else-if="field.type === 'date'"
      :value="textValue"
      value-format="YYYY-MM-DD"
      class="w-full"
      :disabled="disabled"
      @update:value="emit('update:modelValue', $event)"
    />
    <a-switch
      v-else-if="field.type === 'switch'"
      :checked="!!modelValue"
      :disabled="disabled"
      @update:checked="emit('update:modelValue', $event)"
    />

    <!-- 富文本（contenteditable + 简易工具栏） -->
    <template v-else-if="field.type === 'richtext'">
      <div class="rt-toolbar">
        <button
          v-for="cmd in ['bold', 'italic', 'underline']"
          :key="cmd"
          type="button"
          class="rt-btn"
          :disabled="disabled"
          @click="execCmd(cmd)"
        >
          {{ cmd === "bold" ? "B" : cmd === "italic" ? "I" : "U" }}
        </button>
        <span class="rt-hint">富文本编辑</span>
      </div>
      <div
        ref="rtRef"
        class="rt-editor"
        :class="{ disabled }"
        :contenteditable="!disabled"
        @input="emit('update:modelValue', ($event.target as HTMLElement).innerHTML)"
      ></div>
    </template>

    <!-- 图片上传 -->
    <template v-else-if="field.type === 'image'">
      <a-upload accept="image/*" :show-upload-list="false" :before-upload="(f: any) => onFilePick(f)">
        <a-button :disabled="disabled"><cloud-upload-outlined /> 上传图片</a-button>
      </a-upload>
      <img v-if="modelValue" class="sf-img-preview" :src="modelValue" />
    </template>

    <!-- 图片上传 + 裁剪 -->
    <template v-else-if="field.type === 'crop'">
      <a-upload accept="image/*" :show-upload-list="false" :before-upload="(f: any) => onFilePick(f, true)">
        <a-button :disabled="disabled"><scissor-outlined /> 上传并裁剪</a-button>
      </a-upload>
      <img v-if="modelValue" class="sf-img-preview card" :src="modelValue" />
      <a-modal
        :visible="cropOpen"
        title="裁剪图片"
        width="760px"
        :footer="null"
        destroy-on-close
        @cancel="cropOpen = false"
      >
        <div class="crop-wrap">
          <img ref="cropImgRef" :src="cropSrc" class="crop-img" />
        </div>
        <div class="crop-actions">
          <span class="crop-tip">拖动选区调整裁剪范围</span>
          <a-button type="primary" size="small" @click="confirmCrop">确认裁剪</a-button>
        </div>
      </a-modal>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  CloudUploadOutlined,
  ScissorOutlined
} from "@ant-design/icons-vue";
import { computed, nextTick, ref, watch } from "vue";
import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";

const props = defineProps<{
  field: { type: string; placeholder?: string; options?: string[] };
  modelValue?: any;
  disabled?: boolean;
}>();

const emit = defineEmits<{ (e: "update:modelValue", v: any): void }>();

const textValue = computed(() =>
  props.modelValue === undefined || props.modelValue === null ? undefined : props.modelValue
);
const numValue = computed(() =>
  props.modelValue === undefined || props.modelValue === null ? undefined : Number(props.modelValue)
);
const arrValue = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue : []
);

// ---------- 富文本 ----------
const rtRef = ref<HTMLElement>();

// 外部值同步进编辑器（避免光标跳动：仅内容不同步时写入）
watch(
  () => props.modelValue,
  (v) => {
    if (rtRef.value && rtRef.value.innerHTML !== (v || "")) {
      rtRef.value.innerHTML = v || "";
    }
  },
  { immediate: true }
);

function execCmd(cmd: string) {
  rtRef.value?.focus();
  document.execCommand(cmd);
  emit("update:modelValue", rtRef.value?.innerHTML || "");
}

// ---------- 图片 / 裁剪 ----------
const cropOpen = ref(false);
const cropSrc = ref("");
const cropImgRef = ref<HTMLImageElement>();
let cropper: Cropper | null = null;

function onFilePick(file: any, needCrop = false) {
  const reader = new FileReader();
  reader.onload = () => {
    const dataURL = reader.result as string;
    if (needCrop) {
      cropSrc.value = dataURL;
      cropOpen.value = true;
      nextTick(() => {
        if (cropImgRef.value) {
          cropper?.destroy();
          cropper = new Cropper(cropImgRef.value, {
            viewMode: 1,
            autoCropArea: 0.8,
            background: false
          });
        }
      });
    } else {
      emit("update:modelValue", dataURL);
    }
  };
  reader.readAsDataURL(file);
  return false; // 阻止自动上传
}

function confirmCrop() {
  const dataURL = cropper?.getCroppedCanvas({ maxWidth: 1600 })?.toDataURL("image/png");
  if (dataURL) emit("update:modelValue", dataURL);
  cropOpen.value = false;
}

watch(cropOpen, (open) => {
  if (!open) {
    cropper?.destroy();
    cropper = null;
  }
});
</script>

<style scoped lang="scss">
.schema-field {
  width: 100%;
}
.w-full {
  width: 100%;
}
.sf-img-preview {
  margin-top: 8px;
  max-width: 100%;
  max-height: 180px;
  border-radius: 4px;
  border: 1px solid #e8e8e8;
  &.card {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }
}
.rt-toolbar {
  display: flex;
  gap: 4px;
  margin-bottom: 4px;
  .rt-btn {
    min-width: 26px;
    height: 24px;
    border: 1px solid #d9d9d9;
    border-radius: 3px;
    background: #fff;
    cursor: pointer;
    font-size: 12px;
    &:nth-child(1) {
      font-weight: 700;
    }
    &:nth-child(2) {
      font-style: italic;
    }
    &:nth-child(3) {
      text-decoration: underline;
    }
    &:hover {
      border-color: #00599c;
      color: #00599c;
    }
  }
  .rt-hint {
    font-size: 11px;
    color: #bbb;
    align-self: center;
    margin-left: 4px;
  }
}
.rt-editor {
  min-height: 90px;
  max-height: 220px;
  overflow-y: auto;
  padding: 8px 10px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.6;
  color: #333;
  outline: none;
  &:focus {
    border-color: #00599c;
  }
  &.disabled {
    background: #f5f5f5;
    cursor: not-allowed;
  }
  :deep(img) {
    max-width: 100%;
  }
}
.crop-wrap {
  max-height: 480px;
  overflow: hidden;
  .crop-img {
    max-width: 100%;
    display: block;
  }
}
.crop-actions {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  .crop-tip {
    font-size: 12px;
    color: #999;
  }
}
</style>
