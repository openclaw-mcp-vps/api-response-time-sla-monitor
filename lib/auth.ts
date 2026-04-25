import crypto from "node:crypto";

const ACCESS_COOKIE_NAME = "sla_access";

function getAccessSecret() {
  return (
    process.env.ACCESS_COOKIE_SECRET ||
    process.env.STRIPE_WEBHOOK_SECRET ||
    "replace-me-in-production"
  );
}

function toBase64Url(input: string) {
  return Buffer.from(input, "utf-8").toString("base64url");
}

function fromBase64Url(input: string) {
  return Buffer.from(input, "base64url").toString("utf-8");
}

function sign(payload: string) {
  return crypto
    .createHmac("sha256", getAccessSecret())
    .update(payload)
    .digest("base64url");
}

export function createAccessCookieValue(email: string) {
  const payload = toBase64Url(email.trim().toLowerCase());
  const signature = sign(payload);
  return `${payload}.${signature}`;
}

export function readAccessCookieValue(cookieValue?: string) {
  if (!cookieValue) {
    return null;
  }

  const [payload, signature] = cookieValue.split(".");
  if (!payload || !signature) {
    return null;
  }

  const expectedSignature = sign(payload);

  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  const decodedEmail = fromBase64Url(payload);
  if (!decodedEmail.includes("@")) {
    return null;
  }

  return decodedEmail;
}

export const ACCESS_COOKIE = ACCESS_COOKIE_NAME;
