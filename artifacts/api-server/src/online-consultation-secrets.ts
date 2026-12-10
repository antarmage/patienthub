import crypto from "node:crypto";

export class OnlineConsultationError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function onlineConfig() {
  const origin = process.env.PUBLIC_APP_URL;
  const key = process.env.ONLINE_CONSULTATION_TOKEN_KEY || process.env.GOOGLE_MEET_TOKEN_KEY;
  if (!origin || !key || !/^[a-f0-9]{64}$/i.test(key)) {
    throw new OnlineConsultationError(503, "Online consultations require a public portal URL and encrypted-token configuration. Contact your administrator.");
  }
  let url: URL;
  try { url = new URL(origin); } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new OnlineConsultationError(503, "PUBLIC_APP_URL must be the HTTPS origin of the patient portal.");
  }
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new OnlineConsultationError(503, "PUBLIC_APP_URL must be the HTTPS origin of the patient portal.");
  }
  return { origin: url.origin, key: Buffer.from(key, "hex") };
}

export function sealOnlineSecret(value: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", onlineConfig().key, iv);
  const bytes = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}

export function openOnlineSecret(value: string): string {
  const bytes = Buffer.from(value, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", onlineConfig().key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}

export function onlineTokenHash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}
