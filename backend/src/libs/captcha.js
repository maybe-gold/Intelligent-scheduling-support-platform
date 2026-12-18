import svgCaptcha from "svg-captcha";
import crypto from "node:crypto";

// 内存验证码库：uuid → { text, expireAt }（5 分钟有效，验证即删）
const store = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of store) {
    if (v.expireAt < now) store.delete(k);
  }
}, 60_000).unref();

export function createCaptcha() {
  const captcha = svgCaptcha.create({
    size: 4,
    noise: 3,
    color: true,
    background: "#f5f7fb",
    width: 120,
    height: 40
  });
  const uuid = crypto.randomUUID();
  store.set(uuid, { text: captcha.text.toLowerCase(), expireAt: Date.now() + 5 * 60_000 });
  const base64 = Buffer.from(captcha.data).toString("base64");
  return {
    captchaBase64Image: `data:image/svg+xml;base64,${base64}`,
    captchaUuid: uuid
  };
}

export function verifyCaptcha(uuid, code) {
  if (!uuid || !code) return false;
  const item = store.get(uuid);
  store.delete(uuid);
  if (!item || item.expireAt < Date.now()) return false;
  return item.text === String(code).toLowerCase();
}
