import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

type Config = { headers?: Record<string, string>; body?: string | null };

function key() {
  const hex = process.env.CRONOSS_ENCRYPTION_KEY ?? "";
  if (!/^[a-f0-9]{64}$/i.test(hex)) throw new Error("Configure CRONOSS_ENCRYPTION_KEY before storing request credentials.");
  return Buffer.from(hex, "hex");
}

export function seal(config: Config) {
  if (!config.body && !Object.keys(config.headers ?? {}).length) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(config), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(value => value.toString("base64")).join(".");
}

export function unseal(value: string | null): Config {
  if (!value) return {};
  const [iv, tag, data] = value.split(".").map(part => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));
}
