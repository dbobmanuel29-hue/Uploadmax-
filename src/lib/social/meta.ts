import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export function hashOAuthState(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function encryptionKey() {
  const raw = process.env.SOCIAL_TOKEN_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(raw)) throw new Error("SOCIAL_TOKEN_ENCRYPTION_KEY must be a 32-byte hexadecimal key.");
  return Buffer.from(raw, "hex");
}

export function encryptSocialToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), version: 1 };
}

export function decryptSocialToken(value: { ciphertext: string; iv: string; tag: string }) {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(value.iv, "base64"));
  decipher.setAuthTag(Buffer.from(value.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(value.ciphertext, "base64")), decipher.final()]).toString("utf8");
}

export function metaConfig() {
  const appId = process.env.META_APP_ID || "";
  const appSecret = process.env.META_APP_SECRET || "";
  const configId = process.env.META_LOGIN_CONFIG_ID || "";
  const redirectUri = process.env.META_INSTAGRAM_REDIRECT_URI || "";
  const version = process.env.META_GRAPH_API_VERSION || "v24.0";
  if (!appId || !appSecret || !configId || !redirectUri) {
    throw new Error("Meta integration is not configured. Add META_APP_ID, META_APP_SECRET, META_LOGIN_CONFIG_ID and META_INSTAGRAM_REDIRECT_URI in the deployment environment.");
  }
  const callback = new URL(redirectUri);
  if (callback.protocol !== "https:" && callback.hostname !== "localhost") throw new Error("META_INSTAGRAM_REDIRECT_URI must use HTTPS.");
  return { appId, appSecret, configId, redirectUri: callback.toString(), version };
}
