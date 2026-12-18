<template>
  <div class="panel-box">
    <div class="pb-head">
      <span class="pb-title">{{ title }}</span>
      <span class="pb-tools" @click="$emit('more')" v-if="showMore">
        <slot name="tool">{{ moreText }} <right-outlined /></slot>
      </span>
    </div>
    <div class="pb-body">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
// 大屏通用面板框：渐变角标 + 标题 + 工具按钮
import { RightOutlined } from "@ant-design/icons-vue";

defineProps<{
  title: string;
  showMore?: boolean;
  moreText?: string;
}>();
defineEmits(["more"]);
</script>

<style scoped lang="scss">
.panel-box {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(160deg, rgba(0, 41, 79, 0.55), rgba(0, 41, 79, 0.2));
  border: 1px solid rgba(0, 136, 240, 0.3);
  border-radius: 6px;
  padding: 10px 12px;
  position: relative;
  &::before {
    content: "";
    position: absolute;
    top: -1px;
    left: -1px;
    width: 14px;
    height: 14px;
    border-top: 2px solid #35c6ff;
    border-left: 2px solid #35c6ff;
    border-top-left-radius: 6px;
  }
  &::after {
    content: "";
    position: absolute;
    bottom: -1px;
    right: -1px;
    width: 14px;
    height: 14px;
    border-bottom: 2px solid #35c6ff;
    border-right: 2px solid #35c6ff;
    border-bottom-right-radius: 6px;
  }
  .pb-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    flex-shrink: 0;
    .pb-title {
      color: #cfe9ff;
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 2px;
      padding-left: 8px;
      border-left: 3px solid #0088f0;
      line-height: 1.2;
    }
    .pb-tools {
      font-size: 12px;
      color: rgba(53, 198, 255, 0.8);
      cursor: pointer;
      &:hover { color: #35c6ff; }
    }
  }
  .pb-body {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
}
</style>
