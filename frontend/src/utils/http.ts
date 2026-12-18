import axios, { type AxiosRequestConfig } from "axios";
import { message } from "ant-design-vue";
import { useUserStore } from "@/store/user";

const SUCCESS_CODE = ["200", "0", 200];

const http = axios.create({
  baseURL: import.meta.env.VITE_APP_API_URL,
  timeout: 600000
});

// 请求拦截：附带 token（Authorization 头，无前缀）
http.interceptors.request.use((config) => {
  const { getToken } = useUserStore();
  const url: string = config.url || "";
  if (getToken && !url.includes("/login") && !url.includes("createCode")) {
    config.headers["Authorization"] = getToken;
  }
  return config;
});

// 响应拦截：解包 { code, data, message }
http.interceptors.response.use(
  (response) => {
    const res = response.data;
    if (SUCCESS_CODE.includes(res.code)) {
      return res.data;
    }
    if (["401", "403", 401, 403].includes(res.code)) {
      handleExpiredToken();
      return Promise.reject(res);
    }
    res.message && message.error(res.message);
    return Promise.reject(res);
  },
  (error) => {
    if (
      error.code === "ECONNABORTED" ||
      error.message === "Network Error" ||
      error.message?.includes("timeout")
    ) {
      message.error("请求超时");
    } else if (error.response?.status === 401 || error.response?.status === 403) {
      handleExpiredToken();
    } else {
      message.error(error.message || "请求异常");
    }
    return Promise.reject(error);
  }
);

let expiring = false;
function handleExpiredToken() {
  if (expiring) return;
  expiring = true;
  message.error("登录失效，请重新登录");
  sessionStorage.clear();
  setTimeout(() => {
    expiring = false;
    location.href =
      (import.meta.env.VITE_APP_BASE_URL || "") + "login";
  }, 800);
}

export function useHttp<T = any>(config: AxiosRequestConfig): Promise<T> {
  // 响应拦截器已解包 data，这里断言为业务数据类型
  return http.request<T, T>(config) as Promise<T>;
}

export default http;
