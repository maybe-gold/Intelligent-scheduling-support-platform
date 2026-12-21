import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";

// 环境变量统一走 .env / .env.local（见 .env.example）：
//   VITE_PORT          开发服务器端口
//   VITE_APP_BASE_URL  路由 base（默认空）
//   VITE_PROXY_TARGET  后端接口地址（开发代理 /api -> 该地址）
//   VITE_TIANDITU_KEY  天地图密钥（首页卫星图）
export default defineConfig(({ mode }) => {
  // 第三个参数 "" 表示同时加载不带 VITE_ 前缀的变量
  const env = loadEnv(mode, process.cwd(), "");

  return {
    // 默认 "/"：产物资源用绝对路径（/assets/...），history 模式深链接刷新
    // 不会把资源解析到子路径导致白屏；子目录部署时用 env 覆盖
    base: env.VITE_APP_BASE_URL || "/",
    define: {
      // Cesium 引擎静态资源（Workers/Assets）所在路径：public/cesium/
      CESIUM_BASE_URL: JSON.stringify("/cesium/")
    },
    plugins: [vue()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url))
      }
    },
    css: {
      preprocessorOptions: {
        less: {
          modifyVars: {
            "primary-color": "#00599C",
            "text-color": "#515a6e",
            "table-header-bg": "#F5F7FB",
            "border-radius-base": "4px"
          },
          javascriptEnabled: true
        },
        scss: {
          additionalData: `@use "@/assets/styles/function.scss" as *;\n`
        }
      }
    },
    server: {
      host: true,
      port: Number(env.VITE_PORT) || 3008,
      open: false,
      proxy: {
        "/api": {
          target: env.VITE_PROXY_TARGET || "http://localhost:8788",
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/api/, "")
        }
      }
    },
    build: {
      outDir: "dist",
      chunkSizeWarningLimit: 2048,
      rollupOptions: {
        output: {
          manualChunks: {
            vue: ["vue", "vue-router", "pinia"],
            antd: ["ant-design-vue"],
            icons: ["@ant-design/icons-vue"],
            echarts: ["echarts"]
          }
        }
      }
    }
  };
});
