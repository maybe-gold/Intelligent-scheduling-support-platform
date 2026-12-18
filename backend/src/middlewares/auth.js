import jwt from "jsonwebtoken";
import config from "../config/index.js";

// 白名单：无需登录即可访问
const WHITE_LIST = [
  "/login",
  "/sm2/getPublicKey",
  "/login/getCaptcha",
  "/sso/mockLogin",
  "/health"
];

export function authMiddleware(req, res, next) {
  const path = req.path;
  if (WHITE_LIST.some((w) => path.startsWith(w))) {
    return next();
  }
  const token = req.headers["authorization"];
  if (!token) {
    return res.fail(401, "未登录");
  }
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    req.user = payload; // { userId, username }
    next();
  } catch (e) {
    return res.fail(401, "登录失效，请重新登录");
  }
}
