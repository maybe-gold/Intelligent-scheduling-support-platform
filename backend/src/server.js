import config from "./config/index.js";
import { createApp } from "./app.js";
import { ping } from "./dao/pool.js";
import { startLiveSimulator } from "./libs/liveSimulator.js";
import { startFreightSeedTimer } from "./libs/freightSeed.js";

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`[smart-port-dispatch] backend listening on :${config.port}`);
  ping()
    .then(() => {
      console.log("[db] connected");
      startLiveSimulator();
      startFreightSeedTimer(); // 演示数据保鲜：freight_record 缺失日期自动补齐
    })
    .catch((e) =>
      console.warn(`[db] NOT connected (${e.message}) — 请检查 MySQL 与 .env 配置`)
    );
});

process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

export default server;
