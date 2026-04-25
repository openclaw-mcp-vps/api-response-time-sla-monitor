import { NextRequest, NextResponse } from "next/server";

import { ensureDatabase, query } from "@/lib/database";
import {
  extractPurchaseEmail,
  parseStripeWebhookEvent,
  verifyStripeWebhookSignature
} from "@/lib/lemon-squeezy";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json(
      { message: "STRIPE_WEBHOOK_SECRET is not configured." },
      { status: 500 }
    );
  }

  const signatureHeader = request.headers.get("stripe-signature");
  if (!signatureHeader) {
    return NextResponse.json({ message: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();

  const validSignature = verifyStripeWebhookSignature({
    rawBody,
    signatureHeader,
    secret: webhookSecret
  });

  if (!validSignature) {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 401 });
  }

  const event = parseStripeWebhookEvent(rawBody);

  if (event.type === "checkout.session.completed" || event.type === "invoice.paid") {
    const email = extractPurchaseEmail(event);

    if (email) {
      await ensureDatabase();

      const session = event.data.object;
      const customerId =
        typeof session.customer === "string" ? session.customer : null;
      const checkoutSessionId =
        typeof session.id === "string" ? session.id : null;

      await query(
        `INSERT INTO entitlements (
          email,
          source,
          customer_id,
          checkout_session_id,
          purchase_date,
          expires_at
        ) VALUES ($1, 'stripe', $2, $3, NOW(), NULL)
        ON CONFLICT (email)
        DO UPDATE SET
          source = 'stripe',
          customer_id = EXCLUDED.customer_id,
          checkout_session_id = EXCLUDED.checkout_session_id,
          purchase_date = NOW(),
          expires_at = NULL`,
        [email, customerId, checkoutSessionId]
      );
    }
  }

  if (
    event.type === "customer.subscription.deleted" ||
    event.type === "invoice.payment_failed"
  ) {
    const email = extractPurchaseEmail(event);

    if (email) {
      await ensureDatabase();
      await query(`UPDATE entitlements SET expires_at = NOW() WHERE email = $1`, [email]);
    }
  }

  return NextResponse.json({ received: true });
}
