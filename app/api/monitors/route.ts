import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ACCESS_COOKIE, readAccessCookieValue } from "@/lib/auth";
import {
  createMonitor,
  getDashboardSnapshot,
  runMonitorById,
  startMonitoringScheduler
} from "@/lib/monitor";

export const runtime = "nodejs";

const createMonitorSchema = z.object({
  name: z.string().min(2).max(120),
  provider: z.string().min(2).max(120),
  url: z.string().url(),
  method: z
    .enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
    .optional(),
  headers: z.record(z.string()).optional(),
  expectedStatus: z.number().int().min(100).max(599).optional(),
  timeoutMs: z.number().int().min(500).max(60000).optional(),
  checkIntervalMinutes: z.number().int().min(1).max(60).optional(),
  slaTarget: z.number().min(90).max(100).optional(),
  monthlyCostUsd: z.number().min(0).max(1000000).optional(),
  creditPerDowntimeMinuteUsd: z.number().min(0).max(10000).optional(),
  latencyBudgetMs: z.number().int().min(50).max(120000).optional()
});

function isAuthorized(request: NextRequest) {
  return Boolean(readAccessCookieValue(request.cookies.get(ACCESS_COOKIE)?.value));
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  startMonitoringScheduler();
  const snapshot = await getDashboardSnapshot();
  return NextResponse.json(snapshot);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const parsed = createMonitorSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Invalid monitor payload.",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  startMonitoringScheduler();

  const monitor = await createMonitor(parsed.data);
  const firstCheck = await runMonitorById(monitor.id);

  return NextResponse.json({ monitor, firstCheck }, { status: 201 });
}
