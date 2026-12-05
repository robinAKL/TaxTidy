import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** Read at call time so a build without secrets still succeeds; a running production server refuses to work without one. */
function secret() {
  const s = process.env.APP_SECRET;
  if (!s && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("APP_SECRET must be set in production");
  }
  return s ?? "dev-only-secret-change-me";
}

export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const hmac = (s: string) => createHmac("sha256", secret()).update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Short-lived signed URL token for a file download (used by MCP clients). */
export function signFile(docId: string, ttlSeconds = 600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${hmac(`${docId}.${exp}`)}`;
}
export function verifyFileSig(docId: string, sig: string) {
  const [exp, mac] = sig.split(".");
  if (!exp || !mac || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(mac, hmac(`${docId}.${exp}`));
}
