import { AlertTriangle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AlertItem } from "@/types/monitor";

interface SLABreachAlertProps {
  alerts: AlertItem[];
}

export function SLABreachAlert({ alerts }: SLABreachAlertProps) {
  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base text-emerald-300">No active SLA alerts</CardTitle>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base text-rose-300">Active SLA Breach Alerts</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-start gap-3 rounded-lg border border-rose-500/20 bg-rose-500/5 p-3"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-300" />
            <div>
              <p className="text-sm font-medium text-rose-200">{alert.message}</p>
              <p className="text-xs text-slate-400">
                Triggered {new Date(alert.triggeredAt).toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
