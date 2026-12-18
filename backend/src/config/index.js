import "dotenv/config";

const config = {
  port: Number(process.env.PORT) || 8788,
  db: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "smartport_dispatch",
    connectionLimit: Number(process.env.DB_POOL) || 10,
    charset: "utf8mb4"
  },
  jwt: {
    secret: process.env.JWT_SECRET || "smartport-dev-secret",
    expiresIn: "8h"
  },
  demoLive: process.env.DEMO_LIVE !== "0"
};

export default config;
