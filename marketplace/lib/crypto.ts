import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
function key() {
  const k = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "hex");
  if (k.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes of hex");
  return k;
}
export function encrypt(plain: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
export function decrypt(enc: string) {
  const b = Buffer.from(enc, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
