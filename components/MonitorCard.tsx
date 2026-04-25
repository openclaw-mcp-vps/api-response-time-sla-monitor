"use client";

import { formatDistanceToNow } from "date-fns";
import { Activity, Clock3, DollarSign } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonitorWithMetrics } from "@/types/monitor";

interface MonitorCardProps {
  monitor: MonitorWithMetrics;
}

export function MonitorCard({ monitor }: MonitorCardProps) {
  const chartData = monitor.recentChecks.map((check) => ({
    time: new Date(check.checkedAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    }),
    responseMs: check.responseTimeMs ?? 0,
    success: check.success
  }));

  return (
    <Card className="dashboard-grid-bg">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base text-slate-100">{monitor.name}</CardTitle>
            <CardDescription>
              {monitor.provider} · {monitor.url}
            </CardDescription>
          </div>
          <span
            className={`rounded-full border px-2 py-1 text-xs font-medium ${
              monitor.metrics.isBreaching
                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {monitor.metrics.isBreaching ? "Breaching SLA" : "Within SLA"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Uptime</p>
            <p className="mt-1 text-lg font-semibold text-slate-100">
              {monitor.metrics.uptimePercentage.toFixed(3)}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Avg Response</p>
            <p className="mt-1 text-lg font-semibold text-slate-100">
              {monitor.metrics.averageResponseTimeMs.toFixed(0)}ms
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Breach Minutes</p>
            <p className="mt-1 text-lg font-semibold text-rose-300">
              {monitor.metrics.breachMinutes.toFixed(2)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Credit Estimate</p>
            <p className="mt-1 text-lg font-semibold text-sky-300">
              ${monitor.metrics.estimatedCreditUsd.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="h-52 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" />
              <XAxis dataKey="time" stroke="#94a3b8" tick={{ fontSize: 11 }} />
              <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: 8,
                  color: "#e2e8f0"
                }}
              />
              <Line
                type="monotone"
                dataKey="responseMs"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={{ r: 2 }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" />
            Last check{" "}
            {monitor.lastCheckedAt
              ? formatDistanceToNow(new Date(monitor.lastCheckedAt), { addSuffix: true })
              : "pending"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Activity className="h-3 w-3" />
            {monitor.metrics.totalChecks} checks this month
          </span>
          <span className="inline-flex items-center gap-1">
            <DollarSign className="h-3 w-3" />
            Vendor cost ${monitor.monthlyCostUsd.toFixed(2)} / month
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
