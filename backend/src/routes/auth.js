import { Router } from "express";
import jwt from "jsonwebtoken";
import config from "../config/index.js";
import { getPublicKeyHex, decrypt, sha256 } from "../libs/sm2.js";
// 验证码（演示版登录已关闭；恢复校验时取消注释并还原下方登录校验段）
// import { createCaptcha, verifyCaptcha } from "../libs/captcha.js";
import { query } from "../dao/pool.js";

const router = Router();

/** SM2 公钥 */
router.get("/sm2/getPublicKey", (req, res) => {
  res.ok(getPublicKeyHex());
});

// 图形验证码（演示版已关闭，接口保留以便随时恢复）
// router.get("/login/getCaptcha", (req, res) => {
//   res.ok(createCaptcha());
// });

/** 登录（password 为 SM2 密文，C1C3C2）
 *  验证码校验已按演示需求注释：恢复时取消下方 verifyCaptcha 段落注释，
 *  并同步恢复 Login.vue 中的验证码表单与 getCaptcha 调用。
 */
router.post("/login", async (req, res, next) => {
  try {
    const { username, password, captchaCode, captchaUuid } = req.body || {};
    // ---- 验证码校验（演示版已关闭）----
    // if (!verifyCaptcha(captchaUuid, captchaCode)) {
    //   return res.fail("900002", "验证码错误");
    // }
    void captchaCode;
    void captchaUuid;
    const plain = decrypt(password);
    if (plain === null) {
      return res.fail("900001", "密码解密失败");
    }
    const rows = await query(
      `SELECT u.id, u.username, u.true_name, u.org_code, u.dept_id, u.phone, u.pic, u.status
         FROM sys_user u WHERE u.username = ? AND u.password_hash = ?`,
      [username, sha256(plain)]
    );
    if (!rows.length || rows[0].status === 0) {
      return res.fail("900001", "用户名或密码错误");
    }
    const token = jwt.sign(
      { userId: rows[0].id, username: rows[0].username },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    res.ok({ token });
  } catch (e) {
    next(e);
  }
});

/** 模拟统一门户 SSO（原单一窗口登录） */
router.get("/sso/mockLogin", async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT id, username FROM sys_user WHERE username = 'admin' AND status = 1`
    );
    if (!rows.length) return res.fail(500, "演示账号未初始化");
    const token = jwt.sign(
      { userId: rows[0].id, username: rows[0].username },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    res.ok({ token, username: rows[0].username });
  } catch (e) {
    next(e);
  }
});

export default router;
