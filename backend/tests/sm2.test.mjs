import { test } from "node:test";
import assert from "node:assert/strict";
import { sm2 } from "sm-crypto";
import { keyPair, decrypt, sha256 } from "../src/libs/sm2.js";

test("SM2 国密闭环：模拟前端加密 → 后端解密还原明文", () => {
  const pwd = "admin123";
  // 与 Login.vue 完全一致的调用：cipherMode=1（C1C3C2）
  const cipher = sm2.doEncrypt(pwd, keyPair.publicKey, 1);
  assert.equal(decrypt(cipher), pwd);
});

test("SM2 密钥对成对：公钥加密的密文私钥才可解", () => {
  const wrong = sm2.generateKeyPairHex();
  const cipher = sm2.doEncrypt("x", wrong.publicKey, 1);
  assert.notEqual(decrypt(cipher), "x");
});

test("非法密文解密返回空串（falsy，登录逻辑视为失败）而不抛错", () => {
  assert.equal(decrypt("not-hex-zzzz"), "");
});

test("口令哈希与 02_base.sql 种子一致：admin123 / 123456 双账号体系", () => {
  // admin 的种子哈希
  assert.equal(
    sha256("admin123"),
    "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9"
  );
  // sched01 / warn01 / view01 等账号的种子哈希
  assert.equal(
    sha256("123456"),
    "8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92"
  );
});
