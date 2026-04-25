import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ACCESS_COOKIE, createAccessCookieValue } from "@/lib/auth";
import { ensureDatabase, query } from "@/lib/database";

export const runtime = "nodejs";

const payloadSchema = z.object({
  email: z.string().email()
});

export async function POST(request: NextRequest) {
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "A valid email is required." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();

  await ensureDatabase();

  const entitlement = await query(
    `SELECT email
     FROM entitlements
     WHERE email = $1
       AND (expires_at IS NULL OR expires_at > NOW())
     LIMIT 1`,
    [email]
  );

  if (entitlement.rowCount === 0) {
    return NextResponse.json(
      {
        message:
          "No active purchase found for this email yet. Complete checkout and ensure Stripe webhooks are configured."
      },
      { status: 403 }
    );
  }

  const response = NextResponse.json({ message: "Dashboard unlocked." });

  response.cookies.set({
    name: ACCESS_COOKIE,
    value: createAccessCookieValue(email),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  return response;
}
