/// <reference types="vite/client" />

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

declare module "vue3-seamless-scroll";
declare module "nprogress";

// public/geo/*.json 供 echarts.registerMap 直接引入（Vite 构建期打包）
declare module "*.json";
