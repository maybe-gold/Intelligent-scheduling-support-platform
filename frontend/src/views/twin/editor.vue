<template>
  <div class="twin-editor">
    <!-- 顶栏 -->
    <div class="te-topbar">
      <a-button size="small" @click="goBack">返回副通道</a-button>
      <span class="te-title">数字孪生场景配置 · 星门港副通道</span>
      <a-button
        size="small"
        type="primary"
        :loading="saving"
        @click="save"
      >
        保存配置
      </a-button>
    </div>

    <div class="te-body">
      <!-- 左：模型库（缩略预览，点击选中放置） -->
      <div class="te-lib">
        <div class="te-sec">模型库</div>
        <div class="te-lib-tip">点击模型 → 在 3D 场景中点击地面放置；再点一次取消</div>
        <div
          v-for="m in EDITOR_MODEL_OPTIONS"
          :key="m.key"
          class="te-model"
          :class="{ selected: placingModel?.glbKey === m.key }"
          @click="togglePlacing(m)"
        >
          <ModelThumb :url="m.value" />
          <span class="te-model-name">{{ m.label }}</span>
        </div>
      </div>

      <!-- 中：3D 孪生场景（可编辑：所见即所得） -->
      <div class="te-scenewrap">
        <TwinScene
          ref="twinRef"
          :scene="sceneConfig"
          editable
          :placing-model="placingModel"
          @model-place="onModelPlace"
          @model-select="onModelSelect"
          @model-moved="onModelMoved"
        />
        <button class="te-reset-view" title="回到场景中心点" @click="resetView">
          恢复视角
        </button>
      </div>

      <!-- 右：属性面板 -->
      <div class="te-props">
        <div class="te-sec-row">
          <div class="te-sec">已放置模型（{{ form.models.length }}）</div>
          <a-button
            size="small"
            :disabled="!selectedKey"
            @click="clearAllSelection"
          >
            取消选中
          </a-button>
        </div>
        <div
          v-for="(m, i) in form.models"
          :key="m.uid ?? m.glbKey"
          class="te-item"
          :class="{ active: selectedKey === m.uid }"
        >
          <div class="te-item-head" @click="selectByIndex(i)">
            <span class="te-item-name">{{ i + 1 }}. {{ m.name }}</span>
            <button
              class="te-item-x"
              title="删除"
              @click.stop="removeByUid(m.uid)"
            >
              ✕
            </button>
          </div>
          <div class="te-item-pos">
            {{ m.lng.toFixed(5) }}, {{ m.lat.toFixed(5) }}
          </div>
          <!-- 手风琴：选中项展开属性调整 -->
          <div v-if="selectedKey === m.uid" class="te-item-props">
            <div class="te-field te-slider">
              <span>旋转°</span>
              <a-slider
                :value="m.rotDeg"
                :min="0"
                :max="360"
                :step="1"
                @update:value="(v: number) => updateTransform('rot', v)"
              />
            </div>
            <div class="te-field te-slider">
              <span>缩放</span>
              <a-slider
                :value="m.scale"
                :min="0.01"
                :max="10"
                :step="0.01"
                @update:value="(v: number) => updateTransform('scale', v)"
              />
            </div>
          </div>
        </div>
        <div v-if="!form.models.length" class="te-lib-tip">
          从左侧模型库放置；或点击 3D 场景中的模型选中
        </div>

        <div class="te-sec" style="margin-top: 14px">场景设置</div>
        <div class="te-field">
          <span>中心经度</span>
          <a-input-number
            v-model:value="form.center_lng"
            :step="0.0001"
            size="small"
          />
        </div>
        <div class="te-field">
          <span>中心纬度</span>
          <a-input-number
            v-model:value="form.center_lat"
            :step="0.0001"
            size="small"
          />
        </div>
        <div class="te-field">
          <span>覆盖范围°</span>
          <a-input-number
            v-model:value="form.span_deg"
            :step="0.001"
            :min="0.002"
            :max="0.05"
            size="small"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 数字孪生场景配置编辑器：编辑视图就是 3D 孪生场景本身（所见即所得）——
// 从模型库选中模型，在 3D 场景中点击地面放置；点击模型选中（金环高亮），
// 按住拖拽移动位置；右侧滑条实时调整旋转/缩放。保存 PUT 到后端。
import { message } from "ant-design-vue";
import { onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import TwinScene, {
  type TwinModelConfig,
  type TwinSceneConfig,
} from "@/components/screen/TwinScene.vue";
import ModelThumb from "./ModelThumb.vue";
import {
  EDITOR_MODEL_OPTIONS,
  type EditorModelOption,
} from "@/config/models";
import http from "@/utils/http";

interface EditorModel {
  glbKey: string;
  name: string;
  lng: number;
  lat: number;
  rotDeg: number;
  scale: number;
  uid: string; // 实例唯一标识（同一模型可放置多次）
}

const router = useRouter();
const twinRef = ref<any>(null);
const sceneConfig = ref<TwinSceneConfig | null>(null);
const placingModel = ref<{ glbKey: string; name: string } | null>(null);
const selectedKey = ref("");
const saving = ref(false);
const form = reactive({
  name: "星门港副通道",
  center_lng: 97.851,
  center_lat: 24.011,
  span_deg: 0.006,
  models: [] as EditorModel[],
});



/** 模型库点击：选中/取消放置模型 */
function togglePlacing(m: EditorModelOption) {
  if (placingModel.value?.glbKey === m.key) {
    placingModel.value = null;
  } else {
    placingModel.value = { glbKey: m.key, name: m.label };
    message.info(`已选「${m.label}」，点击 3D 场景地面放置`);
  }
}

/** 列表点击：按序号选中（3D 场景金环同步） */
function selectByIndex(i: number) {
  const m = form.models[i];
  if (!m) return;
  selectedKey.value = m.uid;
  twinRef.value?.selectModelVisual(m.uid);
}

/** TwinScene 事件：地面落位新模型（视觉已由 TwinScene 完成，这里记录数据）。
 *  放置一次后自动退出放置模式，防止误点连续生成多个 */
function onModelPlace(cfg: TwinModelConfig) {
  form.models.push({
    glbKey: cfg.glbKey,
    name: cfg.name,
    lng: cfg.lng,
    lat: cfg.lat,
    rotDeg: cfg.rotDeg,
    scale: cfg.scale,
    uid: cfg.uid ?? `${cfg.glbKey}#${Date.now()}`,
  });
  selectedKey.value = cfg.uid ?? "";
  placingModel.value = null; // 单次放置即退出，需要再放就重新点模型库
}

/** TwinScene 事件：点击选中模型（uid 为空串 = 场景点击空白取消选中） */
function onModelSelect(uid: string) {
  selectedKey.value = uid;
}

/** 「取消选中」按钮：清空所有选中状态，恢复地图拖拽交互 */
function clearAllSelection() {
  selectedKey.value = "";
  twinRef.value?.clearSelection();
}

/** 「恢复视角」按钮：相机回到场景中心点 */
function resetView() {
  twinRef.value?.resetView();
}

/** TwinScene 事件：拖拽移动（实时回写数据） */
function onModelMoved(uid: string, lng: number, lat: number) {
  const m = form.models.find((x) => x.uid === uid);
  if (m) {
    m.lng = lng;
    m.lat = lat;
  }
}

/** 滑条：更新旋转/缩放（同步到 TwinScene 视觉） */
function updateTransform(kind: "rot" | "scale", v: number) {
  const m = form.models.find((x) => x.uid === selectedKey.value);
  if (!m) return;
  if (kind === "rot") m.rotDeg = v;
  else m.scale = v;
  twinRef.value?.setModelTransform(m.uid, m.rotDeg, m.scale);
}

/** 列表/场景 ✕：按实例 uid 删除模型（3D 场景同步移除） */
function removeByUid(uid: string) {
  form.models = form.models.filter((x) => x.uid !== uid);
  twinRef.value?.removeModelVisual(uid);
  if (selectedKey.value === uid) selectedKey.value = "";
}

async function save() {
  saving.value = true;
  try {
    await http.put("/twin-scene", {
      name: form.name,
      center_lng: form.center_lng,
      center_lat: form.center_lat,
      span_deg: form.span_deg,
      models: form.models,
    });
    message.success("场景配置已保存");
    // 保存成功：回到副通道预览（带 lane 参数直驻副通道 tab）
    router.replace({ path: "/voucher/gateway", query: { lane: "second" } });
  } catch {
    message.error("保存失败，请稍后重试");
  }
  saving.value = false;
}

function goBack() {
  router.replace({ path: "/voucher/gateway", query: { lane: "second" } });
}

onMounted(async () => {
  try {
    const scene: any = await http.get("/twin-scene");
    if (scene) {
      form.name = scene.name || form.name;
      form.center_lng = Number(scene.center_lng);
      form.center_lat = Number(scene.center_lat);
      form.span_deg = Number(scene.span_deg) || form.span_deg;
      // 已放置模型名称同步为模型库最新命名（glbKey 已不在库中的保留旧名）
      const libName = new Map(EDITOR_MODEL_OPTIONS.map((o) => [o.key, o.label]));
      form.models = (scene.models || []).map((m: any, i: number) => ({
        glbKey: m.glbKey,
        name: libName.get(m.glbKey) ?? m.name,
        lng: Number(m.lng),
        lat: Number(m.lat),
        rotDeg: Number(m.rotDeg) || 0,
        scale: Number(m.scale) || 1,
        uid: m.uid ?? `${m.glbKey}#${i + 1}`,
      }));
    }
  } catch {
    /* 无配置/接口异常时用默认值 */
  }
  // 配置就绪后传入 3D 场景（TwinScene watch 场景对象引用变化自动构建）
  sceneConfig.value = {
    name: form.name,
    center_lng: form.center_lng,
    center_lat: form.center_lat,
    span_deg: form.span_deg,
    models: form.models as any,
  };
});
</script>

<style scoped lang="scss">
.twin-editor {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: #04101f;
  color: #cfe9ff;
  .te-topbar {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 16px;
    border-bottom: 1px solid rgba(53, 198, 255, 0.25);
    .te-title {
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 1px;
      flex: 1;
    }
  }
  .te-body {
    flex: 1;
    display: flex;
    gap: 10px;
    padding: 10px;
    min-height: 0;
  }
  .te-sec {
    font-size: 12px;
    font-weight: 600;
    color: #7fd6ff;
    margin-bottom: 8px;
    letter-spacing: 1px;
  }
  .te-lib-tip {
    font-size: 11px;
    color: rgba(159, 212, 255, 0.55);
    margin-bottom: 8px;
  }
  .te-sec-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    .te-sec {
      margin-bottom: 0;
    }
  }
  .te-lib {
    width: 220px;
    flex-shrink: 0;
    background: rgba(53, 198, 255, 0.05);
    border: 1px solid rgba(53, 198, 255, 0.25);
    border-radius: 8px;
    padding: 10px;
    overflow: auto;
    .te-model {
      font-size: 12px;
      padding: 6px;
      margin-bottom: 8px;
      cursor: pointer;
      border: 1px solid rgba(53, 198, 255, 0.25);
      border-radius: 8px;
      transition: background 0.15s;
      &:hover {
        background: rgba(53, 198, 255, 0.12);
      }
      &.selected {
        border-color: #35c6ff;
        background: rgba(53, 198, 255, 0.1);
      }
      .te-model-name {
        display: block;
        margin-top: 4px;
        font-size: 11px;
        color: rgba(207, 233, 255, 0.85);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }
  .te-scenewrap {
    flex: 1;
    position: relative;
    border: 1px solid rgba(53, 198, 255, 0.25);
    border-radius: 8px;
    overflow: hidden;
    .te-reset-view {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 10;
      font-size: 12px;
      padding: 4px 12px;
      cursor: pointer;
      font-family: inherit;
      color: #ffd04b;
      background: rgba(4, 18, 28, 0.85);
      border: 1px solid rgba(255, 208, 75, 0.55);
      border-radius: 6px;
      transition:
        background 0.15s,
        color 0.15s;
      &:hover {
        color: #04121c;
        background: #ffd04b;
      }
    }
  }
  .te-props {
    width: 250px;
    flex-shrink: 0;
    background: rgba(53, 198, 255, 0.05);
    border: 1px solid rgba(53, 198, 255, 0.25);
    border-radius: 8px;
    padding: 10px;
    overflow: auto;
    .te-field {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 12px;
      > span {
        width: 68px;
        flex-shrink: 0;
        color: rgba(207, 233, 255, 0.8);
      }
      :deep(.ant-input-number) {
        flex: 1;
      }
      &.te-slider {
        display: block;
        > span {
          display: block;
          width: auto;
          margin-bottom: 2px;
        }
      }
    }
    .te-item {
      display: flex;
      flex-direction: column;
      padding: 6px 8px;
      margin-bottom: 6px;
      border: 1px solid rgba(255, 208, 75, 0.4);
      border-radius: 6px;
      font-size: 12px;
      background: rgba(255, 208, 75, 0.06);
      .te-item-name {
        color: #ffd04b;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .te-item-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        cursor: pointer;
      }
      .te-item-x {
        width: 20px;
        height: 20px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        line-height: 1;
        cursor: pointer;
        color: rgba(207, 233, 255, 0.7);
        background: transparent;
        border: none;
        border-radius: 4px;
        transition:
          background 0.15s,
          color 0.15s;
        &:hover {
          color: #ff9b9b;
          background: rgba(255, 155, 155, 0.14);
        }
      }
      .te-item-props {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px dashed rgba(53, 198, 255, 0.25);
      }
      .te-item-pos {
        font-size: 11px;
        font-family: Consolas, monospace;
        color: rgba(159, 212, 255, 0.55);
      }
    }
  }
}
</style>
