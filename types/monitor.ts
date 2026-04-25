export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export interface Monitor {
  id: string;
  name: string;
  provider: string;
  url: string;
  method: HttpMethod;
  headers: Record<string, string>;
  expectedStatus: number;
  timeoutMs: number;
  checkIntervalMinutes: number;
  slaTarget: number;
  monthlyCostUsd: number;
  creditPerDowntimeMinuteUsd: number;
  latencyBudgetMs: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt: string | null;
}

export interface NewMonitorInput {
  name: string;
  provider: string;
  url: string;
  method?: HttpMethod;
  headers?: Record<string, string>;
  expectedStatus?: number;
  timeoutMs?: number;
  checkIntervalMinutes?: number;
  slaTarget?: number;
  monthlyCostUsd?: number;
  creditPerDowntimeMinuteUsd?: number;
  latencyBudgetMs?: number;
}

export interface MonitorCheck {
  id: string;
  monitorId: string;
  checkedAt: string;
  responseTimeMs: number | null;
  statusCode: number | null;
  success: boolean;
  errorMessage: string | null;
}

export interface SlaMetrics {
  uptimePercentage: number;
  averageResponseTimeMs: number;
  allowedDowntimeMinutes: number;
  actualDowntimeMinutes: number;
  breachMinutes: number;
  failedChecks: number;
  totalChecks: number;
  latencyBreachChecks: number;
  estimatedCreditUsd: number;
  isBreaching: boolean;
}

export interface MonitorWithMetrics extends Monitor {
  metrics: SlaMetrics;
  recentChecks: MonitorCheck[];
}

export interface AlertItem {
  id: string;
  monitorId: string;
  severity: "down" | "slow";
  message: string;
  triggeredAt: string;
  resolvedAt: string | null;
}

export interface VendorReportRow {
  provider: string;
  monitorCount: number;
  averageUptimePercentage: number;
  averageResponseTimeMs: number;
  estimatedCreditUsd: number;
  breachedMonitors: number;
}

export interface DashboardSnapshot {
  monitors: MonitorWithMetrics[];
  alerts: AlertItem[];
  vendorReport: VendorReportRow[];
  generatedAt: string;
}
