"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { VendorReportRow } from "@/types/monitor";

interface VendorReportProps {
  rows: VendorReportRow[];
}

function toCsv(rows: VendorReportRow[]) {
  const header = [
    "Provider",
    "Monitors",
    "Average Uptime (%)",
    "Average Response Time (ms)",
    "Breached Monitors",
    "Estimated Credit (USD)"
  ];

  const lines = rows.map((row) => [
    row.provider,
    row.monitorCount,
    row.averageUptimePercentage.toFixed(3),
    row.averageResponseTimeMs.toFixed(0),
    row.breachedMonitors,
    row.estimatedCreditUsd.toFixed(2)
  ]);

  return [header, ...lines].map((line) => line.join(",")).join("\n");
}

export function VendorReport({ rows }: VendorReportProps) {
  const handleExport = () => {
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vendor-sla-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base text-slate-100">Vendor Report</CardTitle>
        <Button size="sm" variant="outline" onClick={handleExport}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-slate-400">
                <th className="px-2 py-2">Provider</th>
                <th className="px-2 py-2">Monitors</th>
                <th className="px-2 py-2">Avg Uptime</th>
                <th className="px-2 py-2">Avg Response</th>
                <th className="px-2 py-2">Breaches</th>
                <th className="px-2 py-2">Estimated Credit</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-2 py-4 text-slate-400" colSpan={6}>
                    Add at least one monitor to generate provider-level SLA report rows.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.provider} className="border-b border-slate-900">
                    <td className="px-2 py-2 text-slate-100">{row.provider}</td>
                    <td className="px-2 py-2 text-slate-300">{row.monitorCount}</td>
                    <td className="px-2 py-2 text-slate-300">
                      {row.averageUptimePercentage.toFixed(3)}%
                    </td>
                    <td className="px-2 py-2 text-slate-300">
                      {row.averageResponseTimeMs.toFixed(0)}ms
                    </td>
                    <td className="px-2 py-2 text-slate-300">{row.breachedMonitors}</td>
                    <td className="px-2 py-2 text-sky-300">
                      ${row.estimatedCreditUsd.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
