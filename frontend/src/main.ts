import { createApp } from "vue";
import { createPinia } from "pinia";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";
import Antd from "ant-design-vue";
import "dayjs/locale/zh-cn";
import App from "./App.vue";
import router from "./router";
import { i18n } from "./i18n";
import "ant-design-vue/dist/antd.less";
import "./assets/styles/index.scss";
import { Vue3SeamlessScroll } from "vue3-seamless-scroll";
import { registerChart } from "./components/chart";
import { registerDirectives } from "./directives/permission";
import { registerIcons } from "./utils/registerIcons";
import ListLayout from "./components/common/ListLayout.vue";
import DataTable from "./components/common/DataTable.vue";
// dayjs 全局语言由 src/i18n/index.ts 按持久化语言初始化（此处不能再固定 zh-cn 覆盖它）；
// 上方 import "dayjs/locale/zh-cn" 仅负责注册语言包供其调用

const app = createApp(App);

// pinia + 持久化（v3 API：默认导出即插件；key 默认取 store id）
const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);
app.use(pinia);

// 全量注册 antd 组件 + 按需注册图标白名单（模板 kebab-case + 菜单种子 icon）
app.use(Antd);
registerIcons(app);

registerChart(app);
registerDirectives(app);
app.component("vue3-seamless-scroll", Vue3SeamlessScroll);
app.component("Vue3SeamlessScroll", Vue3SeamlessScroll);
app.component("ListLayout", ListLayout);
app.component("DataTable", DataTable);
app.use(i18n);
app.use(router);
app.mount("#app");
