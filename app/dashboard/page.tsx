import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { ACCESS_COOKIE, readAccessCookieValue } from "@/lib/auth";
import { getDashboardSnapshot, startMonitoringScheduler } from "@/lib/monitor";
import { DashboardView } from "@/components/DashboardView";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const accessEmail = readAccessCookieValue(cookieStore.get(ACCESS_COOKIE)?.value);

  if (!accessEmail) {
    redirect("/");
  }

  startMonitoringScheduler();
  const snapshot = await getDashboardSnapshot();

  return <DashboardView initialSnapshot={snapshot} accessEmail={accessEmail} />;
}
