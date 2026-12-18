import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sm2 } from "sm-crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEY_FILE = path.resolve(__dirname, "../../.sm2keys.json");

/**
 * SM2 密钥对：首次启动生成并落盘（.sm2keys.json，应加入 .gitignore）
 * 前端 sm2.doEncrypt(pwd, pub, 1) 与后端 doDecrypt(pwd, priv, 1) 互逆（C1C3C2）
 */
function loadKeyPair() {
  try {
    if (fs.existsSync(KEY_FILE)) {
      const { publicKey, privateKey } = JSON.parse(fs.readFileSync(KEY_FILE, "utf-8"));
      if (publicKey && privateKey) return { publicKey, privateKey };
    }
  } catch (e) {
    /* 重新生成 */
  }
  const kp = sm2.generateKeyPairHex();
  fs.writeFileSync(KEY_FILE, JSON.stringify(kp, null, 2));
  return kp;
}

export const keyPair = loadKeyPair();

export function getPublicKeyHex() {
  return keyPair.publicKey;
}

export function decrypt(cipherHex) {
  try {
    return sm2.doDecrypt(cipherHex, keyPair.privateKey, 1);
  } catch (e) {
    return null;
  }
}

import crypto from "node:crypto";
export function sha256(text) {
  return crypto.createHash("sha256").update(text || "").digest("hex");
}
