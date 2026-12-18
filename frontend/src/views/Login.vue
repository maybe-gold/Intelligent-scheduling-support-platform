<template>
  <div class="login-page">
    <div class="lang-float">
      <LangSwitch light />
    </div>
    <div class="login-card">
      <div class="login-left">
        <div class="brand-title">{{ t("login.brand") }}</div>
        <div class="brand-sub">SMART PORT DISPATCH SUPPORT PLATFORM</div>
        <div class="brand-features">
          <div class="feat-item" v-for="f in features" :key="f">
            <check-circle-outlined class="feat-icon" />
            <span>{{ f }}</span>
          </div>
        </div>
      </div>
      <div class="login-right">
        <div class="form-title">{{ t("login.accountLogin") }}</div>
        <a-form layout="vertical" @submit.prevent>
          <a-form-item>
            <a-input
              v-model:value="loginFormState.username"
              size="large"
              :placeholder="t('login.usernamePlaceholder')"
              @pressEnter="onLogin"
            >
              <template #prefix><user-outlined class="input-icon" /></template>
            </a-input>
          </a-form-item>
          <a-form-item>
            <a-input-password
              v-model:value="loginFormState.password"
              size="large"
              :placeholder="t('login.passwordPlaceholder')"
              @pressEnter="onLogin"
            >
              <template #prefix><lock-outlined class="input-icon" /></template>
            </a-input-password>
          </a-form-item>
          <!-- 验证码（演示版已关闭；恢复时取消注释，并还原 onLogin 校验与后端 verifyCaptcha）
          <a-form-item>
            <div class="captcha-row">
              <a-input
                v-model:value="loginFormState.captchaCode"
                size="large"
                placeholder="验证码"
                @pressEnter="onLogin"
              />
              <div class="captcha-img" @click="onGetVerifyCode" title="点击刷新">
                <img v-if="identifyCode" :src="identifyCode" alt="验证码" />
                <span v-else>加载中</span>
              </div>
            </div>
          </a-form-item>
          -->
          <a-button
            type="primary"
            size="large"
            block
            :loading="loading"
            @click="onLogin"
          >
            {{ t("login.loginBtn") }}
          </a-button>
          <div class="demo-accounts">
            <div class="da-label">{{ t("login.demoAccountsTip") }}</div>
            <div class="da-list">
              <div
                v-for="a in demoAccounts"
                :key="a.username"
                class="da-item"
                @click="fillAccount(a)"
              >
                <span class="da-name">{{ a.username }}</span>
                <span class="da-desc">{{ a.desc }}</span>
              </div>
            </div>
          </div>
          <div class="sso-entry">
            <a @click="goSso">{{ t("login.ssoEntry") }}</a>
          </div>
        </a-form>
      </div>
    </div>
    <div class="login-footer">{{ t("login.footer") }}</div>
  </div>
</template>

<script setup lang="ts">
import { message } from "ant-design-vue";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useUserStore } from "@/store/user";
import { useMenuStore } from "@/store/menu";
import { useDataDicStore } from "@/store/dict";
import LangSwitch from "@/components/common/LangSwitch.vue";
import {
  dicList,
  getMenu,
  getUserPointList,
  login
  // getVerifyCode（演示版登录已关闭验证码；恢复时取消注释）
} from "@/api/sys";
// @ts-ignore
import { sm2 } from "sm-crypto";

const { t } = useI18n();
const router = useRouter();
const route = useRoute();

const { saveToken, saveUserPointList } = useUserStore();
const { save: saveDicData } = useDataDicStore();
const { save: saveMenuData } = useMenuStore();

// 语言包里的特性列表（随语言切换）
const features = computed(() => [
  t("login.featureOverview"),
  t("login.featureWarning"),
  t("login.featureTimeliness"),
  t("login.featureIntegration")
]);

// 演示账号快选：直观展示 RBAC 菜单差异（点击填充 → 直接登录）
const demoAccounts = computed(() => [
  { username: "admin", password: "admin123", desc: t("login.roleAdmin") },
  { username: "sched01", password: "123456", desc: t("login.roleSched") },
  { username: "view01", password: "123456", desc: t("login.roleView") }
]);

function fillAccount(a: { username: string; password: string }) {
  loginFormState.value.username = a.username;
  loginFormState.value.password = a.password;
  message.success(t("login.fillSuccess", { name: a.username }));
}

const loading = ref(false);
const loginFormState = ref({
  username: "",
  password: "",
  captchaCode: "",
  captchaUuid: ""
});
const publicKey = ref("");

// 验证码（演示版已关闭；恢复时取消注释，并还原模板表单、onLogin 校验与后端校验）
// const identifyCode = ref("");
// async function onGetVerifyCode() {
//   const res: any = await getVerifyCode();
//   identifyCode.value = res.captchaBase64Image;
//   loginFormState.value.captchaUuid = res.captchaUuid;
// }

async function onGetPublicKey() {
  publicKey.value = (await getPublicKeySafe()) as string;
}
async function getPublicKeySafe() {
  try {
    return await import("@/api/sys").then((m) => m.getPublicKey());
  } catch (e) {
    return "";
  }
}

/** 登录后初始化：菜单 / 权限点 / 字典 */
async function initAfterLogin() {
  const menuRes: any = await getMenu();
  const menus = menuRes?.menus || [];
  if (!menus.length) {
    message.info(t("login.noMenuPermission"));
    throw "没有权限菜单";
  }
  const tree = menus.map((item: any) => ({
    title: item.name,
    url: item.url,
    icon: item.icon,
    children:
      item.childrenList?.map((child: any) => ({
        title: child.name,
        url: child.url,
        icon: child.icon,
        children:
          child.childrenList?.map((childs: any) => ({
            title: childs.name,
            url: childs.url,
            icon: childs.icon
          })) || []
      })) || []
  }));
  saveMenuData(tree);

  try {
    const points: any = await getUserPointList();
    saveUserPointList(points || []);
  } catch (e) {
    /* 权限点失败不阻断登录 */
  }
  try {
    const dic: any = await dicList();
    saveDicData(dic || []);
  } catch (e) {
    /* 字典失败不阻断登录 */
  }
}

async function onLogin() {
  const f = loginFormState.value;
  if (!f.username || !f.password) {
    message.warning(t("login.needAccount"));
    return;
  }
  // 验证码校验（演示版已关闭）
  // if (!f.captchaCode) {
  //   message.warning("请输入验证码");
  //   return;
  // }
  loading.value = true;
  try {
    // SM2 加密密码（cipherMode=1 C1C3C2，与后端互逆）
    const encPwd = sm2.doEncrypt(f.password, publicKey.value, 1);
    const res: any = await login({
      username: f.username,
      password: encPwd
      // captchaCode: f.captchaCode,（演示版已关闭）
      // captchaUuid: f.captchaUuid
    });
    saveToken(res.token);
    await initAfterLogin();
    // 登录后默认进首页；redirect 仅用于会话过期后的原页续接
    const redirect = (route.query.redirect as string) || "";
    router.replace(!redirect || redirect === "/" ? "/dashboard" : redirect);
  } catch (e) {
    saveToken("");
    // onGetVerifyCode();（演示版已关闭）
  } finally {
    loading.value = false;
  }
}

function goSso() {
  router.replace("/sso/callback?code=demo");
}

onMounted(() => {
  // onGetVerifyCode();（演示版登录已关闭验证码）
  onGetPublicKey();
});
</script>

<style scoped lang="scss">
.login-page {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(1200px 600px at 20% 10%, rgba(0, 90, 160, 0.55), transparent 60%),
    radial-gradient(900px 500px at 85% 85%, rgba(0, 136, 240, 0.35), transparent 55%),
    linear-gradient(135deg, #062038 0%, #0a2f4f 45%, #06253f 100%);
  position: relative;
  overflow: hidden;
  .lang-float {
    position: absolute;
    top: 18px;
    right: 24px;
    z-index: 10;
  }
}
.login-card {
  width: 860px;
  max-width: 94vw;
  min-height: 480px;
  display: flex;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}
.login-left {
  flex: 1.15;
  padding: 48px 40px;
  color: #fff;
  background:
    radial-gradient(600px 300px at 10% 0%, rgba(0, 136, 240, 0.35), transparent 60%),
    linear-gradient(160deg, rgba(9, 31, 41, 0.92), rgba(6, 32, 56, 0.88));
  display: flex;
  flex-direction: column;
  .brand-title {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: 2px;
    background: linear-gradient(90deg, #ffffff, #9fd4ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .brand-sub {
    margin-top: 10px;
    font-size: 12px;
    letter-spacing: 3px;
    color: rgba(255, 255, 255, 0.45);
  }
  .brand-features {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
    .feat-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
      color: rgba(255, 255, 255, 0.85);
      .feat-icon {
        color: #35c6ff;
      }
    }
  }
}
.login-right {
  flex: 1;
  background: #fff;
  padding: 48px 44px;
  .form-title {
    font-size: 20px;
    font-weight: 600;
    color: #16283c;
    margin-bottom: 28px;
    position: relative;
    padding-left: 12px;
    &::before {
      content: "";
      position: absolute;
      left: 0;
      top: 4px;
      bottom: 4px;
      width: 4px;
      border-radius: 2px;
      background: #00599c;
    }
  }
  .input-icon {
    color: #9aa4b1;
  }
  .captcha-row {
    display: flex;
    gap: 10px;
    align-items: stretch;
    .captcha-img {
      width: 120px;
      border: 1px solid #d9d9d9;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      overflow: hidden;
      background: #f5f7fb;
      img {
        width: 100%;
        height: 100%;
        object-fit: fill;
      }
      span {
        color: #9aa4b1;
        font-size: 12px;
      }
    }
  }
  .demo-accounts {
    margin-top: 18px;
    .da-label {
      font-size: 12px;
      color: #8a94a2;
      margin-bottom: 8px;
    }
    .da-list {
      display: flex;
      gap: 8px;
      .da-item {
        flex: 1;
        min-width: 0;
        padding: 8px 6px;
        border: 1px solid #dce4ee;
        border-radius: 6px;
        cursor: pointer;
        text-align: center;
        transition: all 0.2s;
        &:hover {
          border-color: #00599c;
          background: #f0f7ff;
        }
        .da-name {
          display: block;
          font-size: 13px;
          font-weight: 600;
          color: #16283c;
        }
        .da-desc {
          display: block;
          margin-top: 2px;
          font-size: 10px;
          color: #8a94a2;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
    }
  }
  .sso-entry {
    margin-top: 16px;
    text-align: center;
    font-size: 13px;
    a {
      color: #00599c;
    }
  }
}
.login-footer {
  position: absolute;
  bottom: 20px;
  color: rgba(255, 255, 255, 0.35);
  font-size: 12px;
  letter-spacing: 1px;
}
</style>
