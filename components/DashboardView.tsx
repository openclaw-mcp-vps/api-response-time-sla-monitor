"use client";

import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw, Zap } from "lucide-react";

import type { DashboardSnapshot } from "@/types/monitor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateMonitorForm } from "@/components/CreateMonitorForm";
import { MonitorCard } from "@/components/MonitorCard";
import { SLABreachAlert } from "@/components/SLABreachAlert";
import { VendorReport } from "@/components/VendorReport";

interface DashboardViewProps {
  initialSnapshot: DashboardSnapshot;
  accessEmail: string;
}

export function DashboardView({ initialSnapshot, accessEmail }: DashboardViewProps) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);
  const [runningChecks, setRunningChecks] = useState(false);

  const summary = useMemo(() => {
    const monitorCount = snapshot.monitors.length;
    const totalEstimatedCredits = snapshot.monitors.reduce(
      (sum, monitor) => sum + monitor.metrics.estimatedCreditUsd,
      0
    );
    const breachingMonitors = snapshot.monitors.filter((m) => m.metrics.isBreaching).length;

    return {
      monitorCount,
      totalEstimatedCredits,
      breachingMonitors
    };
  }, [snapshot]);

  const refreshSnapshot = async () => {
    setRefreshing(true);

    try {
      const response = await fetch("/api/monitors", {
        method: "GET",
        cache: "no-store"
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as DashboardSnapshot;
      setSnapshot(data);
    } finally {
      setRefreshing(false);
    }
  };

  const runChecksNow = async () => {
    setRunningChecks(true);

    try {
      await fetch("/api/ping", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ forceAll: true })
      });
      await refreshSnapshot();
    } finally {
      setRunningChecks(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-400">Signed in with purchased email</p>
          <h1 className="text-2xl font-semibold text-slate-100">{accessEmail}</h1>
          <p className="text-sm text-slate-400">
            Snapshot updated {formatDistanceToNow(new Date(snapshot.generatedAt), { addSuffix: true })}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" onClick={refreshSnapshot} disabled={refreshing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={runChecksNow} disabled={runningChecks}>
            <Zap className="mr-2 h-4 w-4" />
            {runningChecks ? "Running checks..." : "Run Checks Now"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-slate-400">Monitors</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-slate-100">{summary.monitorCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-slate-400">Breaching Monitors</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-rose-300">{summary.breachingMonitors}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-slate-400">Estimated Monthly Credits</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-sky-300">
              ${summary.totalEstimatedCredits.toFixed(2)}
            </p>
          </CardContent>
        </Card>
      </div>

      <CreateMonitorForm onCreated={refreshSnapshot} />

      <SLABreachAlert alerts={snapshot.alerts} />

      <section className="grid gap-4">
        {snapshot.monitors.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-slate-100">No monitors configured yet</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400">
                Add your first endpoint above to start collecting response-time and uptime telemetry.
              </p>
            </CardContent>
          </Card>
        ) : (
          snapshot.monitors.map((monitor) => (
            <MonitorCard key={monitor.id} monitor={monitor} />
          ))
        )}
      </section>

      <VendorReport rows={snapshot.vendorReport} />
    </div>
  );
}
