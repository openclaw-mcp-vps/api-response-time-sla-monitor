import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ACCESS_COOKIE, readAccessCookieValue } from "@/lib/auth";
import {
  listMonitors,
  runDueMonitorChecks,
  runMonitorById,
  runSingleMonitorCheck,
  startMonitoringScheduler
} from "@/lib/monitor";

export const runtime = "nodejs";

const payloadSchema = z.object({
  monitorId: z.string().optional(),
  forceAll: z.boolean().optional()
});

function isAuthorized(request: NextRequest) {
  const cookieAccess = readAccessCookieValue(request.cookies.get(ACCESS_COOKIE)?.value);
  if (cookieAccess) {
    return true;
  }

  const key = request.headers.get("x-monitor-key");
  return Boolean(key && process.env.MONITOR_INTERNAL_KEY && key === process.env.MONITOR_INTERNAL_KEY);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  startMonitoringScheduler();
  const result = await runDueMonitorChecks();
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const parsed = payloadSchema.safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request payload." }, { status: 400 });
  }

  startMonitoringScheduler();

  if (parsed.data.monitorId) {
    const check = await runMonitorById(parsed.data.monitorId);
    if (!check) {
      return NextResponse.json({ message: "Monitor not found." }, { status: 404 });
    }

    return NextResponse.json({ checkedCount: 1, failedCount: check.success ? 0 : 1, checks: [check] });
  }

  if (parsed.data.forceAll) {
    const monitors = await listMonitors();
    const checks = await Promise.all(monitors.map((monitor) => runSingleMonitorCheck(monitor)));

    return NextResponse.json({
      checkedCount: checks.length,
      failedCount: checks.filter((check) => !check.success).length,
      checks
    });
  }

  const result = await runDueMonitorChecks();
  return NextResponse.json(result);
}
