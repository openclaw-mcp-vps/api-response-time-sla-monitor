import crypto from "node:crypto";

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: {
    object: Record<string, unknown>;
  };
}

function parseSignatureHeader(header: string) {
  const entries = header.split(",").map((part) => part.trim().split("=") as [string, string]);
  const timestamp = entries.find(([key]) => key === "t")?.[1];
  const signature = entries.find(([key]) => key === "v1")?.[1];

  if (!timestamp || !signature) {
    return null;
  }

  return { timestamp, signature };
}

export function verifyStripeWebhookSignature({
  rawBody,
  signatureHeader,
  secret,
  toleranceSeconds = 300
}: {
  rawBody: string;
  signatureHeader: string;
  secret: string;
  toleranceSeconds?: number;
}) {
  const parsed = parseSignatureHeader(signatureHeader);
  if (!parsed) {
    return false;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const timestampSeconds = Number(parsed.timestamp);

  if (!Number.isFinite(timestampSeconds)) {
    return false;
  }

  if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
    return false;
  }

  const payload = `${parsed.timestamp}.${rawBody}`;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");

  const receivedBuffer = Buffer.from(parsed.signature, "utf-8");
  const expectedBuffer = Buffer.from(expected, "utf-8");

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function parseStripeWebhookEvent(rawBody: string): StripeWebhookEvent {
  const parsed = JSON.parse(rawBody) as StripeWebhookEvent;

  if (!parsed?.type || !parsed?.data?.object) {
    throw new Error("Invalid Stripe webhook payload.");
  }

  return parsed;
}

function getStringValue(input: unknown): string | null {
  return typeof input === "string" ? input : null;
}

function getNestedStringValue(
  obj: Record<string, unknown>,
  key: string,
  nestedKey: string
) {
  const nested = obj[key];
  if (!nested || typeof nested !== "object") {
    return null;
  }

  return getStringValue((nested as Record<string, unknown>)[nestedKey]);
}

export function extractPurchaseEmail(event: StripeWebhookEvent) {
  const session = event.data.object;
  const emailCandidate =
    getStringValue(session.customer_email) ||
    getNestedStringValue(session, "customer_details", "email") ||
    getNestedStringValue(session, "metadata", "email") ||
    getNestedStringValue(session, "metadata", "customer_email");

  return typeof emailCandidate === "string" ? emailCandidate.trim().toLowerCase() : null;
}
