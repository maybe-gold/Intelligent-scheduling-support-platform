<template>
  <div class="lc-form-designer">
    <!-- 左栏 组件面板 -->
    <div class="lc-palette">
      <div class="lc-panel-title">{{ t("formDesigner.paletteTitle") }}</div>
      <div
        v-for="ft in FIELD_TYPES"
        :key="ft.type"
        class="palette-item"
        draggable="true"
        @dragstart="onPaletteDragstart(ft.type, $event)"
      >
        <component :is="ft.icon" class="pi-icon" />
        <span>{{ fieldTypeLabel(ft.type) }}</span>
      </div>
      <div class="palette-tip">{{ t("formDesigner.dragToCanvas") }}</div>
    </div>

    <!-- 中栏 画布 -->
    <div
      class="lc-canvas"
      :class="{ 'drag-over': dragOverIndex !== null }"
      @dragover.prevent="onCanvasDragover"
      @drop.prevent="onCanvasDrop"
    >
      <div class="canvas-head">
        <span class="ch-title">{{ name || t("formDesigner.unnamedForm") }}</span>
        <span class="ch-count">{{ t("formDesigner.fieldsCount", { n: fields.length }) }}</span>
      </div>
      <div class="canvas-body" ref="canvasBodyRef">
        <div
          v-if="dragOverIndex !== null"
          class="insert-line"
          :style="{ top: insertLineY + 'px' }"
        ></div>

          <div
            v-for="(row, ri) in fieldRows"
            :key="`row_${ri}`"
            class="field-row"
          >
            <div
              v-for="cell in row"
              :key="cell.f.key"
              class="field-cell"
              :class="{ selected: selectedKey === cell.f.key }"
              :style="{ flexBasis: (cell.f.span / 24) * 100 + '%' }"
              draggable="true"
              @click.stop="selectedKey = cell.f.key"
              @dragstart="onRowDragstart(cell.i, $event)"
              @dragend="onDragend"
            >
              <div class="fr-inner">
                <drag-outlined class="fr-drag" />
                <span class="fr-label">{{ cell.f.label }}</span>
                <a-tag class="fr-type">{{ fieldTypeLabel(cell.f.type) }}</a-tag>
                <span v-if="cell.f.required" class="fr-required">{{ t("formDesigner.requiredTag") }}</span>
                <span class="fr-placeholder">{{ cell.f.placeholder || fieldTypeLabel(cell.f.type) }}</span>
                <a-button
                  class="fr-del"
                  size="small"
                  type="text"
                  danger
                  @click.stop="removeField(cell.i)"
                >
                  <delete-outlined />
                </a-button>
              </div>
            </div>
          </div>

        <div v-if="!fields.length" class="canvas-empty">
          <drag-outlined class="ce-icon" />
          <div>{{ t("formDesigner.canvasEmpty") }}</div>
        </div>
      </div>
    </div>

    <!-- 右栏 属性面板 -->
    <div class="lc-props">
      <div class="lc-panel-title">{{ t("formDesigner.propsTitle") }}</div>
      <template v-if="selectedField">
        <div class="prop-item">
          <label>{{ t("formDesigner.fieldKey") }}</label>
          <a-input :value="selectedField.key" size="small" disabled />
        </div>
        <div class="prop-item">
          <label>{{ t("formDesigner.fieldLabel") }}</label>
          <a-input v-model:value="selectedField.label" size="small" :placeholder="t('formDesigner.labelPlaceholder')" />
        </div>
        <div class="prop-item">
          <label>{{ t("formDesigner.fieldPlaceholder") }}</label>
          <a-input v-model:value="selectedField.placeholder" size="small" :placeholder="t('formDesigner.fieldPlaceholder')" />
        </div>
        <div class="prop-item">
          <label>{{ t("formDesigner.spanWidth") }}</label>
          <a-radio-group v-model:value="selectedField.span" size="small">
            <a-radio-button :value="24">{{ t("formDesigner.spanFull") }}</a-radio-button>
            <a-radio-button :value="12">{{ t("formDesigner.spanHalf") }}</a-radio-button>
          </a-radio-group>
        </div>
        <div class="prop-item">
          <label>{{ t("formDesigner.requiredLabel") }}</label>
          <a-switch v-model:checked="selectedField.required" size="small" />
        </div>
        <template v-if="hasOptions(selectedField.type)">
          <div class="prop-item">
            <label>{{ t("formDesigner.optionsLabel") }}</label>
            <a-textarea
              :value="(selectedField.options || []).join('\n')"
              :rows="4"
              size="small"
              :placeholder="t('formDesigner.optionsPlaceholder')"
              @update:value="setOptions"
            />
          </div>
        </template>
        <div class="prop-item">
          <label>{{ t("formDesigner.defaultValue") }}</label>
          <a-input
            v-if="['input', 'textarea', 'number'].includes(selectedField.type)"
            v-model:value="selectedField.defaultValue"
            size="small"
            :placeholder="t('formDesigner.defaultValuePlaceholder')"
          />
          <a-select
            v-else-if="selectedField.type === 'select'"
            v-model:value="selectedField.defaultValue"
            size="small"
            :options="(selectedField.options || []).map((o) => ({ label: o, value: o }))"
            allow-clear
            :placeholder="t('formDesigner.defaultOption')"
          />
          <a-switch v-else-if="selectedField.type === 'switch'" v-model:checked="selectedField.defaultValue" />
        </div>
      </template>
      <div v-else class="props-empty">
        <div class="pe-tip">{{ t("formDesigner.propsEmpty") }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DeleteOutlined,
  DragOutlined
} from "@ant-design/icons-vue";

interface FieldSchema {
  key: string;
  type: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  span: number;
  options?: string[];
  defaultValue?: any;
  content?: string;
}

const props = defineProps<{ name: string }>();
const emit = defineEmits<{ (e: "update:name", v: string): void }>();

const { t } = useI18n();

// 字段类型仅存 type 于 Schema，展示文案走 i18n（fieldType.*）
const FIELD_TYPES = [
  { type: "input", icon: "EditOutlined" },
  { type: "textarea", icon: "FileTextOutlined" },
  { type: "number", icon: "CalculatorOutlined" },
  { type: "select", icon: "UnorderedListOutlined" },
  { type: "radio", icon: "CheckCircleOutlined" },
  { type: "checkbox", icon: "CheckSquareOutlined" },
  { type: "date", icon: "CalendarOutlined" },
  { type: "switch", icon: "SwapOutlined" },
  { type: "richtext", icon: "FileMarkdownOutlined" },
  { type: "image", icon: "PictureOutlined" },
  { type: "crop", icon: "ScissorOutlined" }
];

function fieldTypeLabel(type: string) {
  return t(`fieldType.${type}`);
}
function hasOptions(type: string) {
  return ["select", "radio", "checkbox"].includes(type);
}

// ---------- Schema 状态 ----------
const formName = computed({
  get: () => props.name,
  set: (v: string) => emit("update:name", v)
});
const fields = ref<FieldSchema[]>([]);
const selectedKey = ref<string>("");

const selectedField = computed(
  () => fields.value.find((f) => f.key === selectedKey.value) || null
);

/** 栅格行分组：连续字段按 span(24 栅格) 累积成行，整行字段独占一行 */
const fieldRows = computed(() => {
  const rows: { f: FieldSchema; i: number }[][] = [];
  let cur: { f: FieldSchema; i: number }[] = [];
  let acc = 0;
  fields.value.forEach((f, i) => {
    cur.push({ f, i });
    acc += f.span || 24;
    if (acc >= 24) {
      rows.push(cur);
      cur = [];
      acc = 0;
    }
  });
  if (cur.length) rows.push(cur);
  return rows;
});

function newField(type: string): FieldSchema {
  const key = `field_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const base: FieldSchema = {
    key,
    type,
    label: fieldTypeLabel(type),
    span: 24,
    required: false
  };
  if (hasOptions(type))
    base.options = [
      t("formDesigner.option1"),
      t("formDesigner.option2"),
      t("formDesigner.option3")
    ];
  if (["input", "textarea", "number", "date"].includes(type))
    base.placeholder = t("formDesigner.inputPrefix", { field: fieldTypeLabel(type) });
  if (type === "switch") base.defaultValue = false;
  if (type === "richtext") base.defaultValue = t("formDesigner.richtextDefault");
  if (type === "image" || type === "crop") base.content = "";
  return base;
}

// ---------- 拖拽引擎（原生 HTML5 DnD） ----------
const dragOverIndex = ref<number | null>(null);
const insertLineY = ref(0);
const canvasBodyRef = ref<HTMLDivElement>();
let draggingFromIndex = -1;

function onPaletteDragstart(type: string, e: DragEvent) {
  e.dataTransfer?.setData("lowcode-field", JSON.stringify({ op: "add", type }));
  e.dataTransfer!.effectAllowed = "copy";
  draggingFromIndex = -1;
}

function onRowDragstart(index: number, e: DragEvent) {
  e.dataTransfer?.setData("lowcode-field", JSON.stringify({ op: "move", from: index }));
  e.dataTransfer!.effectAllowed = "move";
  draggingFromIndex = index;
  selectedKey.value = fields.value[index]?.key || "";
}

function onDragend() {
  dragOverIndex.value = null;
  draggingFromIndex = -1;
}

function onCanvasDragover(e: DragEvent) {
  e.preventDefault();
  e.dataTransfer!.dropEffect = draggingFromIndex >= 0 ? "move" : "copy";
  const body = canvasBodyRef.value;
  if (!body) return;
  const rows = [...body.querySelectorAll(".field-row")];
  const mouseY = e.clientY;
  let idx = rows.length;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i].getBoundingClientRect();
    if (mouseY < r.top + r.height / 2) {
      idx = i;
      break;
    }
  }
  dragOverIndex.value = idx;
  if (idx === 0 && rows.length) {
    insertLineY.value = rows[0].getBoundingClientRect().top - body.getBoundingClientRect().top;
  } else if (rows.length) {
    const refRow = rows[Math.min(idx, rows.length) - 1];
    insertLineY.value =
      refRow.getBoundingClientRect().bottom - body.getBoundingClientRect().top - 1;
  } else {
    insertLineY.value = 40;
  }
}

function onCanvasDrop(e: DragEvent) {
  e.preventDefault();
  const raw = e.dataTransfer?.getData("lowcode-field");
  const insertAt = dragOverIndex.value ?? fields.value.length;
  dragOverIndex.value = null;
  if (!raw) return;
  try {
    const op = JSON.parse(raw);
    if (op.op === "add") {
      const f = newField(op.type);
      fields.value.splice(insertAt, 0, f);
      selectedKey.value = f.key;
    } else if (op.op === "move") {
      const from = Number(op.from);
      const [moved] = fields.value.splice(from, 1);
      const to = from < insertAt ? insertAt - 1 : insertAt;
      fields.value.splice(to, 0, moved);
      selectedKey.value = moved.key;
    }
  } catch {
    /* ignore */
  }
}

function removeField(index: number) {
  if (fields.value[index]?.key === selectedKey.value) selectedKey.value = "";
  fields.value.splice(index, 1);
}

// ---------- 对外接口 ----------
function setOptions(v: string) {
  if (!selectedField.value) return;
  selectedField.value.options = v.split("\n").map((s) => s.trim()).filter(Boolean);
}

function getSchema() {
  return { mode: "form", title: formName.value, fields: fields.value };
}

function loadSchema(schema: any) {
  formName.value = schema?.title || t("formDesigner.unnamedForm");
  fields.value = schema?.fields || [];
  selectedKey.value = "";
}

defineExpose({ getSchema, loadSchema });
</script>

<style scoped lang="scss">
.lc-form-designer {
  height: 100%;
  display: grid;
  grid-template-columns: 190px 1fr 280px;
  gap: 10px;
  min-height: 0;
}
.lc-palette,
.lc-props {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  padding: 12px;
  overflow-y: auto;
}
.lc-panel-title {
  font-size: 13px;
  color: #00599c;
  letter-spacing: 1px;
  margin-bottom: 10px;
}
.palette-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  color: #333;
  font-size: 12px;
  cursor: grab;
  transition: all 0.15s;
  &:hover {
    border-color: #00599c;
    background: #f0f7ff;
    color: #16283c;
  }
  &:active {
    cursor: grabbing;
  }
  .pi-icon {
    color: #00599c;
  }
}
.palette-tip {
  margin-top: 8px;
  font-size: 11px;
  color: #bbb;
  text-align: center;
}
.lc-canvas {
  position: relative;
  background: #fff;
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  &.drag-over {
    border-color: #00599c;
    background: #f8fbff;
  }
  .canvas-head {
    flex-shrink: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 14px;
    border-bottom: 1px solid #f0f0f0;
    .ch-title {
      color: #16283c;
      font-size: 14px;
      font-weight: 600;
    }
    .ch-count {
      font-size: 11px;
      color: #999;
    }
  }
  .canvas-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    position: relative;
    padding: 10px;
    /* 24 列栅格参考线 */
    background-image: repeating-linear-gradient(
      90deg,
      rgba(0, 136, 240, 0.06) 0,
      rgba(0, 136, 240, 0.06) 1px,
      transparent 1px,
      transparent calc(100% / 24)
    );
  }
  .insert-line {
    position: absolute;
    left: 10px;
    right: 10px;
    height: 3px;
    border-radius: 2px;
    background: #00599c;
    z-index: 5;
    pointer-events: none;
  }
  .field-row {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
    .field-cell {
      min-width: 0;
      flex-grow: 0;
      flex-shrink: 0;
    }
    .field-cell.selected .fr-inner {
      border-color: #00599c;
      background: #f0f7ff;
    }
    .fr-inner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      background: #fff;
    }
    .fr-drag {
      color: #bbb;
      cursor: grab;
    }
    .fr-label {
      color: #333;
      font-size: 13px;
    }
    .fr-type {
      font-size: 10px;
      color: #00599c;
      background: #f0f7ff;
      border-color: #91caff;
    }
    .fr-required {
      font-size: 11px;
      color: #e5484d;
    }
    .fr-placeholder {
      flex: 1;
      min-width: 0;
      font-size: 11px;
      color: #bbb;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .fr-del {
      margin-left: auto;
    }
  }
  .canvas-empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: #bbb;
    font-size: 13px;
    .ce-icon {
      font-size: 32px;
      color: #91caff;
    }
  }
}
.lc-props {
  .prop-item {
    margin-bottom: 12px;
    label {
      display: block;
      font-size: 11px;
      color: #666;
      margin-bottom: 4px;
    }
  }
  .props-empty {
    .pe-tip {
      margin-top: 16px;
      font-size: 11px;
      color: #999;
      line-height: 1.6;
    }
  }
}
</style>
