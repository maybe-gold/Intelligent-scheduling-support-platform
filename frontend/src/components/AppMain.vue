<template>
  <a-layout class="app-main">
    <!-- 侧边栏 -->
    <a-layout-sider
      v-model:collapsed="collapsed"
      :trigger="null"
      collapsible
      :width="220"
      theme="light"
      class="app-sider"
    >
      <div class="sider-logo" @click="goHome">
        <div class="logo-mark">星</div>
        <div v-if="!collapsed" class="logo-text">
          <div class="t1">星枢口岸智能调度</div>
          <div class="t2">SUPPORT PLATFORM</div>
        </div>
      </div>
      <a-menu
        v-model:selectedKeys="selectedKeys"
        v-model:openKeys="openKeys"
        mode="inline"
        theme="dark"
        class="sider-menu"
        @click="onMenuClick"
      >
        <template v-for="item in menus" :key="item.url">
          <a-sub-menu v-if="item.children?.length" :key="item.url">
            <template #title>
              <span class="menu-item-box">
                <component :is="iconOf(item)" class="menu-icon" />
                <span>{{ menuTitle(item.title) }}</span>
              </span>
            </template>
            <template v-for="child in item.children" :key="child.url">
              <a-sub-menu v-if="child.children?.length" :key="child.url" :title="menuTitle(child.title)">
                <a-menu-item v-for="gc in child.children" :key="gc.url">
                  {{ menuTitle(gc.title) }}
                </a-menu-item>
              </a-sub-menu>
              <a-menu-item v-else :key="child.url">
                <span class="menu-item-box">
                  <component :is="iconOf(child)" class="menu-icon" />
                  <span>{{ menuTitle(child.title) }}</span>
                </span>
              </a-menu-item>
            </template>
          </a-sub-menu>
          <a-menu-item v-else :key="item.url">
            <span class="menu-item-box">
              <component :is="iconOf(item)" class="menu-icon" />
              <span>{{ menuTitle(item.title) }}</span>
            </span>
          </a-menu-item>
        </template>
      </a-menu>
    </a-layout-sider>

    <a-layout class="app-right">
      <!-- 顶栏 -->
      <a-layout-header class="app-header">
        <div class="header-left">
          <menu-unfold-outlined
            v-if="collapsed"
            class="trigger"
            @click="toggleCollapsed"
          />
          <menu-fold-outlined v-else class="trigger" @click="toggleCollapsed" />
          <a-breadcrumb class="breadcrumb">
            <a-breadcrumb-item>
              <home-outlined />
            </a-breadcrumb-item>
            <a-breadcrumb-item v-for="c in matchedChain" :key="c.path">
              {{ c.title }}
            </a-breadcrumb-item>          </a-breadcrumb>
        </div>
        <div class="header-right">
          <a-badge :count="msgUnread" :offset="[-4, 4]" size="small">
            <bell-outlined class="header-icon" @click="openNotice" />
          </a-badge>
          <LangSwitch class="header-lang" />
          <a-dropdown>
            <div class="user-box">
              <a-avatar :size="30" :src="userInfo?.pic" class="user-avatar">
                {{ (userInfo?.trueName || "U").slice(0, 1) }}
              </a-avatar>
              <span class="user-name">{{ userInfo?.trueName || userInfo?.username }}</span>
              <down-outlined class="user-arrow" />
            </div>
            <template #overlay>
              <a-menu @click="onUserMenu">
                <a-menu-item key="password">
                  <lock-outlined /> {{ t("layout.changePassword") }}
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item key="logout">
                  <logout-outlined /> {{ t("layout.logout") }}
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </div>
      </a-layout-header>

      <!-- 多标签页 -->
      <div class="tab-bar">
        <a-tabs
          v-model:activeKey="tabActive"
          type="editable-card"
          hide-add
          class="app-tabs"
          @edit="onTabEdit"
          @tabClick="onTabClick"
        >
          <a-tab-pane
            v-for="tab in tabs"
            :key="tab.path"
            :closable="!keepOpenPaths.includes(tab.path)"
          >
            <template #tab>
              <span class="tab-label">{{ menuTitle(tab.title) }}</span>
            </template>
          </a-tab-pane>
        </a-tabs>
      </div>

      <!-- 内容区 -->
      <a-layout-content class="app-content">
        <router-view v-if="route.fullPath !== '/'" v-slot="{ Component }">
          <keep-alive>
            <component :is="Component" />
          </keep-alive>
        </router-view>
        <div v-else class="welcome">
          <a-empty :description="t('layout.welcome')" />
        </div>
      </a-layout-content>
    </a-layout>

    <!-- 修改密码弹窗 -->
    <a-modal
      v-model:visible="pwdVisible"
      :title="t('layout.changePassword')"
      :confirmLoading="pwdLoading"
      @ok="submitPassword"
    >
      <a-form layout="vertical">
        <a-form-item :label="t('layout.oldPassword')" required>
          <a-input-password v-model:value="pwdForm.oldPassword" :placeholder="t('layout.oldPasswordPlaceholder')" />
        </a-form-item>
        <a-form-item :label="t('layout.newPassword')" required>
          <a-input-password v-model:value="pwdForm.newPassword" :placeholder="t('layout.newPasswordPlaceholder')" />
        </a-form-item>
        <a-form-item :label="t('layout.confirmPassword')" required>
          <a-input-password v-model:value="pwdForm.confirmPassword" :placeholder="t('layout.confirmPasswordPlaceholder')" />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 消息中心弹窗：消息通知（已读/未读）+ 今日预警（原取数与渲染逻辑不变） -->
    <a-modal v-model:visible="msgVisible" title="消息中心" :footer="null" width="620px">
      <a-tabs v-model:activeKey="msgTab">
        <a-tab-pane key="msg">
          <template #tab>
            消息通知
            <a-badge v-if="msgUnread" :count="msgUnread" size="small" :offset="[8, -2]" />
          </template>
          <div class="msg-toolbar">
            <span class="msg-unread-tip">
              {{ msgUnread ? `未读 ${msgUnread} 条 · 点击消息标记已读` : "全部已读" }}
            </span>
            <a-button size="small" type="link" :disabled="!msgUnread" @click="onReadAll">
              全部已读
            </a-button>
          </div>
          <a-spin :spinning="msgLoading">
            <div class="msg-list">
              <div
                v-for="m in msgList"
                :key="m.id"
                class="msg-item"
                :class="{ unread: !m.is_read }"
                @click="onRead(m)"
              >
                <span class="msg-dot" />
                <div class="msg-main">
                  <div class="msg-title">
                    <a-tag :color="msgTagColor(m.msg_type)" class="msg-tag">
                      {{ msgTypeText(m.msg_type) }}
                    </a-tag>
                    <span class="msg-title-text">{{ m.title }}</span>
                  </div>
                  <div class="msg-content">{{ m.content }}</div>
                </div>
                <span class="msg-time">{{ m.created_at }}</span>
              </div>
              <a-empty v-if="!msgList.length" description="暂无消息" />
            </div>
          </a-spin>
        </a-tab-pane>
        <a-tab-pane key="warn" tab="今日预警">
          <div class="msg-list">
            <a-list :data-source="taskList" :loading="taskLoading">
              <a-list-item v-for="(t, i) in taskList" :key="i">
                <a-list-item-meta :title="t.title" :description="t.content" />
              </a-list-item>
            </a-list>
          </div>
        </a-tab-pane>
      </a-tabs>
    </a-modal>
  </a-layout>
</template>

<script setup lang="ts">
import { message } from "ant-design-vue";
import {
  BellOutlined,
  DownOutlined,
  HomeOutlined,
  LockOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined
} from "@ant-design/icons-vue";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useUserStore } from "@/store/user";
import { useMenuStore, type MenuItem } from "@/store/menu";
import { useSettingsStore } from "@/store/settings";
import { useTabsStore } from "@/store/tabs";
import { useAppRoute } from "@/hooks/useAppRoute";
import { savePasswordData } from "@/api/sys";
import { menuTitle } from "@/i18n";
import LangSwitch from "@/components/common/LangSwitch.vue";
// @ts-ignore
import { sm2 } from "sm-crypto";
import http from "@/utils/http";
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { userInfo, logout } = useUserStore();
const { list: menus } = useMenuStore();
const { collapsed, toggleCollapsed } = useSettingsStore();
const tabsStore = useTabsStore();

const tabs = computed(() => tabsStore.tabs);
const tabActive = computed({
  get: () => tabsStore.active,
  set: (v) => (tabsStore.active = v)
});
const keepOpenPaths = ["/dashboard"];

const selectedKeys = ref<string[]>([]);
const openKeys = ref<string[]>([]);

// 面包屑：从 useAppRoute 记录的菜单链读取（标题按当前语言翻译）
const { getMatched } = useAppRoute();
const matchedChain = computed(() =>
  getMatched().map((c) => ({ ...c, title: menuTitle(c.title) }))
);

// ============ 菜单 ============
function iconOf(item: MenuItem) {
  return item.icon || "AppstoreOutlined";
}
function onMenuClick({ key }: { key: string }) {
  router.push(key as string);
}
function goHome() {
  router.push("/dashboard");
}

// ============ 多标签 ============
watch(
  () => route.path,
  (path) => {
    if (["/login", "/sso/callback"].includes(path)) return;
    if (router.getRoutes().find((r) => r.path === path)) {
      const title =
        (route.meta?.title as string) || findMenuTitle(path) || t("layout.unnamedTab");
      tabsStore.addTab({ path, title }, keepOpenPaths.includes(path));
      selectedKeys.value = [path];
    }
  },
  { immediate: true }
);
function findMenuTitle(path: string): string {
  let title = "";
  const walk = (items: MenuItem[]) => {
    items.forEach((i) => {
      if (i.url === path) title = i.title;
      i.children && walk(i.children);
    });
  };
  walk(menus);
  return title;
}
function onTabClick(path: string) {
  if (route.path !== path) router.push(path);
}
function onTabEdit(path: string | MouseEvent, action: string) {
  if (action !== "remove") return;
  const next = tabsStore.removeTab(path as string, keepOpenPaths);
  if (next) router.push(next);
}

// ============ 用户菜单 ============
const pwdVisible = ref(false);
const pwdLoading = ref(false);
const pwdForm = reactive({
  oldPassword: "",
  newPassword: "",
  confirmPassword: ""
});
const pubKey = ref("");

function onUserMenu({ key }: { key: string }) {
  if (key === "logout") {
    logout();
    sessionStorage.clear();
    router.replace("/login");
  } else if (key === "password") {
    pwdForm.oldPassword = "";
    pwdForm.newPassword = "";
    pwdForm.confirmPassword = "";
    pwdVisible.value = true;
    fetchPublicKey();
  }
}
async function fetchPublicKey() {
  try {
    pubKey.value = (await http.get("/sm2/getPublicKey")) as any;
  } catch (e) {
    /* ignore */
  }
}
async function submitPassword() {
  const f = pwdForm;
  if (!f.oldPassword || !f.newPassword) {
    message.warning(t("layout.fillAll"));
    return;
  }
  if (f.newPassword !== f.confirmPassword) {
    message.warning(t("layout.pwdMismatch"));
    return;
  }
  pwdLoading.value = true;
  try {
    await savePasswordData({
      userId: userInfo?.id ?? "",
      oldPassword: sm2.doEncrypt(f.oldPassword, pubKey.value, 1),
      newPassword: sm2.doEncrypt(f.newPassword, pubKey.value, 1)
    });
    message.success(t("layout.pwdChanged"));
    pwdVisible.value = false;
    logout();
    sessionStorage.clear();
    router.replace("/login");
  } catch (e) {
    /* 拦截器已提示 */
  } finally {
    pwdLoading.value = false;
  }
}

// ============ 消息中心（铃铛弹窗：消息通知 + 今日预警） ============
const msgVisible = ref(false);
const msgTab = ref("msg");
const msgList = ref<any[]>([]);
const msgUnread = ref(0); // 未读消息数 = 铃铛角标
const msgLoading = ref(false);

function openNotice() {
  msgVisible.value = true;
  loadMessages();
  loadTasks(); // 今日预警页签（原消费逻辑不变）
}

async function loadMessages() {
  msgLoading.value = true;
  try {
    const res: any = await http.get("/message/list");
    msgList.value = res?.list || [];
    msgUnread.value = res?.unread || 0;
  } catch {
    msgList.value = [];
    msgUnread.value = 0;
  } finally {
    msgLoading.value = false;
  }
}

/** 点击消息 → 标记已读：本地即时置灰、未读数减一，失败静默（下次打开以服务端为准） */
async function onRead(m: any) {
  if (m.is_read) return;
  m.is_read = 1;
  msgUnread.value = Math.max(0, msgUnread.value - 1);
  try {
    await http.post("/message/read", { id: m.id });
  } catch {
    /* 忽略 */
  }
}

async function onReadAll() {
  try {
    await http.post("/message/readAll");
    msgList.value.forEach((m) => (m.is_read = 1));
    msgUnread.value = 0;
  } catch {
    /* 拦截器已提示 */
  }
}

function msgTagColor(t: string) {
  const map: Record<string, string> = {
    REPORT: "blue",
    TASK: "purple",
    NOTICE: "cyan",
    ALERT: "orange"
  };
  return map[t] || "default";
}
function msgTypeText(t: string) {
  const map: Record<string, string> = {
    REPORT: "报送",
    TASK: "任务",
    NOTICE: "通知",
    ALERT: "预警",
    SYSTEM: "系统"
  };
  return map[t] || "系统";
}

const taskList = ref<any[]>([]);
const taskLoading = ref(false);
async function loadTasks() {
  taskLoading.value = true;
  try {
    const res: any = await http.get("/monitoringTask/todayWarnings");
    taskList.value = res || [];
  } catch (e) {
    taskList.value = [];
  } finally {
    taskLoading.value = false;
  }
}
// 角标初始化：未读消息数（点已读/全部已读后实时联动）
onMounted(loadMessages);
</script>

<style scoped lang="scss">
// 消息中心弹窗
.msg-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
  .msg-unread-tip {
    font-size: 12px;
    color: #999;
  }
}
.msg-list {
  max-height: 420px;
  overflow-y: auto;
  .msg-item {
    display: flex;
    gap: 10px;
    padding: 10px 12px;
    border-bottom: 1px solid #f5f5f5;
    cursor: pointer;
    transition: background 0.15s;
    &:hover {
      background: #f5f8fc;
    }
    &.unread {
      background: #f0f7ff;
      .msg-dot {
        opacity: 1;
      }
      .msg-title-text {
        font-weight: 600;
        color: #1f2d3d;
      }
    }
    .msg-dot {
      width: 8px;
      height: 8px;
      flex-shrink: 0;
      margin-top: 7px;
      border-radius: 50%;
      background: #1890ff;
      opacity: 0.25;
    }
    .msg-main {
      flex: 1;
      min-width: 0;
      .msg-title {
        display: flex;
        align-items: center;
        gap: 6px;
        .msg-tag {
          flex-shrink: 0;
          margin-right: 0;
        }
        .msg-title-text {
          font-size: 13px;
          color: #555;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
      .msg-content {
        margin-top: 2px;
        font-size: 12px;
        color: #999;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
    .msg-time {
      flex-shrink: 0;
      font-size: 12px;
      color: #bbb;
    }
  }
}

.app-main {
  height: 100vh;
  overflow: hidden;
}
.app-sider {
  background: #16283c !important;
  .sider-logo {
    height: 56px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    cursor: pointer;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    .logo-mark {
      width: 32px;
      height: 32px;
      flex-shrink: 0;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 700;
      background: linear-gradient(135deg, #0088f0, #00599c);
      box-shadow: 0 0 12px rgba(0, 136, 240, 0.5);
    }
    .logo-text {
      white-space: nowrap;
      .t1 {
        color: #fff;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: 1px;
      }
      .t2 {
        color: rgba(255, 255, 255, 0.35);
        font-size: 10px;
        letter-spacing: 1.5px;
      }
    }
  }
  .sider-menu {
    background: transparent;
    border-right: none;
    :deep(.ant-menu-item),
    :deep(.ant-menu-submenu) {
      color: rgba(255, 255, 255, 0.68);
    }
    :deep(.ant-menu-item-selected) {
      background: rgba(0, 136, 240, 0.22);
      color: #fff;
      &::after {
        border-right-color: #0088f0;
      }
    }
    :deep(.ant-menu-submenu-selected) {
      color: #fff;
    }
    .menu-item-box {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      .menu-icon {
        font-size: 15px;
      }
    }
  }
}
.app-right {
  background: #f0f2f5;
}
.app-header {
  height: 50px;
  padding: 0 16px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);
  z-index: 10;
  .header-left {
    display: flex;
    align-items: center;
    gap: 12px;
    .trigger {
      font-size: 17px;
      color: #515a6e;
      cursor: pointer;
    }
  }
  .header-right {
    display: flex;
    align-items: center;
    gap: 20px;
    .header-icon {
      font-size: 17px;
      color: #515a6e;
      cursor: pointer;
    }
    .header-lang {
      margin-right: 2px;
    }
    .user-box {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      .user-avatar {
        background: #00599c;
      }
      .user-name {
        color: #515a6e;
        font-size: 13px;
      }
      .user-arrow {
        font-size: 11px;
        color: #9aa4b1;
      }
    }
  }
}
.tab-bar {
  background: #fff;
  padding: 4px 12px 0;
  .app-tabs {
    :deep(.ant-tabs-nav) {
      margin: 0;
    }
  }
  .tab-label {
    font-size: 13px;
  }
}
.app-content {
  margin: 10px;
  overflow-y: auto;
  background: transparent;
  // 内嵌的大屏外壳（ScreenLayout）适配外壳剩余空间：
  // 默认 100vh 是按根级全屏路由设计的，内嵌时会溢出顶部头 + 多标签栏的高度
  :deep(.screen-layout) {
    height: calc(100vh - 124px);
  }
  .welcome {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff;
    border-radius: 6px;
  }
}
</style>
