import crypto from "node:crypto";

import axios from "axios";
import cron from "node-cron";
import { Resend } from "resend";

import { calculateSlaMetrics } from "@/lib/sla-calculator";
import { ensureDatabase, query, toNumber } from "@/lib/database";
import type {
  AlertItem,
  DashboardSnapshot,
  Monitor,
  MonitorCheck,
  MonitorWithMetrics,
  NewMonitorInput,
  VendorReportRow
} from "@/types/monitor";

type SchedulerGlobal = typeof globalThis & {
  __slaCronStarted?: boolean;
};

const schedulerGlobal = globalThis as SchedulerGlobal;

const resendClient = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

function randomId() {
  return crypto.randomUUID();
}

function rowToMonitor(row: Record<string, unknown>): Monitor {
  return {
    id: String(row.id),
    name: String(row.name),
    provider: String(row.provider),
    url: String(row.url),
    method: String(row.method).toUpperCase() as Monitor["method"],
    headers:
      typeof row.headers_json === "object" && row.headers_json !== null
        ? (row.headers_json as Record<string, string>)
        : {},
    expectedStatus: toNumber(row.expected_status, 200),
    timeoutMs: toNumber(row.timeout_ms, 5000),
    checkIntervalMinutes: toNumber(row.check_interval_minutes, 5),
    slaTarget: toNumber(row.sla_target, 99.9),
    monthlyCostUsd: toNumber(row.monthly_cost_usd, 0),
    creditPerDowntimeMinuteUsd: toNumber(row.credit_per_downtime_minute_usd, 0),
    latencyBudgetMs: toNumber(row.latency_budget_ms, 1000),
    isActive: Boolean(row.is_active),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
    lastCheckedAt: row.last_checked_at
      ? new Date(String(row.last_checked_at)).toISOString()
      : null
  };
}

function rowToAlert(row: Record<string, unknown>): AlertItem {
  return {
    id: String(row.id),
    monitorId: String(row.monitor_id),
    severity: String(row.severity) === "slow" ? "slow" : "down",
    message: String(row.message),
    triggeredAt: new Date(String(row.triggered_at)).toISOString(),
    resolvedAt: row.resolved_at ? new Date(String(row.resolved_at)).toISOString() : null
  };
}

function rowToCheck(row: Record<string, unknown>): MonitorCheck {
  return {
    id: String(row.id),
    monitorId: String(row.monitor_id),
    checkedAt: new Date(String(row.checked_at)).toISOString(),
    responseTimeMs:
      row.response_time_ms === null ? null : toNumber(row.response_time_ms, null as never),
    statusCode: row.status_code === null ? null : toNumber(row.status_code, null as never),
    success: Boolean(row.success),
    errorMessage: row.error_message ? String(row.error_message) : null
  };
}

async function createAlertIfNeeded(
  monitor: Monitor,
  severity: "down" | "slow",
  message: string
) {
  const existing = await query(
    `SELECT id FROM alerts WHERE monitor_id = $1 AND severity = $2 AND resolved_at IS NULL LIMIT 1`,
    [monitor.id, severity]
  );

  if (existing.rowCount && existing.rowCount > 0) {
    return;
  }

  await query(
    `INSERT INTO alerts (id, monitor_id, severity, message, triggered_at)
     VALUES ($1, $2, $3, $4, NOW())`,
    [randomId(), monitor.id, severity, message]
  );

  if (!resendClient || !process.env.ALERT_EMAIL_TO) {
    return;
  }

  try {
    await resendClient.emails.send({
      from: process.env.ALERT_FROM_EMAIL || "SLA Monitor <onboarding@resend.dev>",
      to: [process.env.ALERT_EMAIL_TO],
      subject: `[SLA Monitor] ${monitor.provider} ${monitor.name} is ${severity === "down" ? "down" : "slow"}`,
      html: `<p>${message}</p><p>Monitor: ${monitor.name}</p><p>Provider: ${monitor.provider}</p><p>Endpoint: ${monitor.url}</p>`
    });
  } catch {
    // Ignore email failures; monitor checks are still persisted.
  }
}

async function resolveOpenAlerts(monitorId: string) {
  await query(
    `UPDATE alerts
     SET resolved_at = NOW()
     WHERE monitor_id = $1
       AND resolved_at IS NULL
       AND severity IN ('down', 'slow')`,
    [monitorId]
  );
}

export async function listMonitors() {
  await ensureDatabase();
  const result = await query(`SELECT * FROM monitors ORDER BY created_at DESC`);
  return result.rows.map((row) => rowToMonitor(row));
}

export async function createMonitor(input: NewMonitorInput) {
  await ensureDatabase();

  const now = new Date();
  const id = randomId();

  await query(
    `INSERT INTO monitors (
      id,
      name,
      provider,
      url,
      method,
      headers_json,
      expected_status,
      timeout_ms,
      check_interval_minutes,
      sla_target,
      monthly_cost_usd,
      credit_per_downtime_minute_usd,
      latency_budget_ms,
      created_at,
      updated_at,
      is_active
    ) VALUES (
      $1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, $14, $15, TRUE
    )`,
    [
      id,
      input.name,
      input.provider,
      input.url,
      (input.method || "GET").toUpperCase(),
      JSON.stringify(input.headers || {}),
      input.expectedStatus ?? 200,
      input.timeoutMs ?? 5000,
      input.checkIntervalMinutes ?? 5,
      input.slaTarget ?? 99.9,
      input.monthlyCostUsd ?? 0,
      input.creditPerDowntimeMinuteUsd ?? 0,
      input.latencyBudgetMs ?? 1000,
      now.toISOString(),
      now.toISOString()
    ]
  );

  const created = await query(`SELECT * FROM monitors WHERE id = $1 LIMIT 1`, [id]);
  return rowToMonitor(created.rows[0]);
}

export async function runSingleMonitorCheck(monitor: Monitor): Promise<MonitorCheck> {
  const checkId = randomId();
  const checkedAt = new Date();

  let responseTimeMs: number | null = null;
  let statusCode: number | null = null;
  let success = false;
  let errorMessage: string | null = null;

  const started = Date.now();

  try {
    const response = await axios.request({
      url: monitor.url,
      method: monitor.method,
      headers: monitor.headers,
      timeout: monitor.timeoutMs,
      validateStatus: () => true
    });

    responseTimeMs = Date.now() - started;
    statusCode = response.status;

    success =
      response.status === monitor.expectedStatus &&
      responseTimeMs <= Math.max(monitor.timeoutMs, monitor.latencyBudgetMs * 3);

    if (!success) {
      errorMessage = `Expected status ${monitor.expectedStatus}, got ${response.status}`;
    }
  } catch (error) {
    responseTimeMs = Date.now() - started;
    errorMessage = error instanceof Error ? error.message : "Unknown monitoring error";
    success = false;
  }

  await query(
    `INSERT INTO monitor_checks (
      id,
      monitor_id,
      checked_at,
      response_time_ms,
      status_code,
      success,
      error_message
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      checkId,
      monitor.id,
      checkedAt.toISOString(),
      responseTimeMs,
      statusCode,
      success,
      errorMessage
    ]
  );

  await query(
    `UPDATE monitors SET last_checked_at = $2, updated_at = NOW() WHERE id = $1`,
    [monitor.id, checkedAt.toISOString()]
  );

  if (!success) {
    await createAlertIfNeeded(
      monitor,
      "down",
      `${monitor.name} failed at ${checkedAt.toISOString()}. ${errorMessage ?? "Request failed."}`
    );
  } else if ((responseTimeMs ?? 0) > monitor.latencyBudgetMs) {
    await createAlertIfNeeded(
      monitor,
      "slow",
      `${monitor.name} exceeded latency budget (${responseTimeMs}ms > ${monitor.latencyBudgetMs}ms).`
    );
  } else {
    await resolveOpenAlerts(monitor.id);
  }

  return {
    id: checkId,
    monitorId: monitor.id,
    checkedAt: checkedAt.toISOString(),
    responseTimeMs,
    statusCode,
    success,
    errorMessage
  };
}

export async function runDueMonitorChecks() {
  await ensureDatabase();

  const dueMonitors = await query(
    `SELECT *
     FROM monitors
     WHERE is_active = TRUE
       AND (
         last_checked_at IS NULL
         OR last_checked_at <= NOW() - (check_interval_minutes || ' minute')::interval
       )
     ORDER BY last_checked_at NULLS FIRST`
  );

  const monitors = dueMonitors.rows.map((row) => rowToMonitor(row));

  const checks = await Promise.all(monitors.map((monitor) => runSingleMonitorCheck(monitor)));

  return {
    checkedCount: checks.length,
    failedCount: checks.filter((check) => !check.success).length,
    checks
  };
}

export async function runMonitorById(monitorId: string) {
  await ensureDatabase();

  const result = await query(`SELECT * FROM monitors WHERE id = $1 LIMIT 1`, [monitorId]);
  if (result.rowCount === 0) {
    return null;
  }

  return runSingleMonitorCheck(rowToMonitor(result.rows[0]));
}

async function buildMonitorMetrics(monitor: Monitor): Promise<MonitorWithMetrics> {
  const aggregate = await query(
    `SELECT
      COUNT(*)::int AS total_checks,
      COALESCE(SUM(CASE WHEN success THEN 1 ELSE 0 END), 0)::int AS successful_checks,
      COALESCE(AVG(response_time_ms) FILTER (WHERE success), 0)::float AS avg_response_time_ms,
      COALESCE(SUM(CASE WHEN NOT success THEN 1 ELSE 0 END), 0)::int AS failed_checks,
      COALESCE(
        SUM(
          CASE WHEN success AND response_time_ms > $2 THEN 1 ELSE 0 END
        ),
        0
      )::int AS latency_breach_checks
     FROM monitor_checks
     WHERE monitor_id = $1
       AND checked_at >= date_trunc('month', NOW())`,
    [monitor.id, monitor.latencyBudgetMs]
  );

  const summary = aggregate.rows[0] || {
    total_checks: 0,
    successful_checks: 0,
    avg_response_time_ms: 0,
    failed_checks: 0,
    latency_breach_checks: 0
  };

  const recentChecksResult = await query(
    `SELECT *
     FROM monitor_checks
     WHERE monitor_id = $1
     ORDER BY checked_at DESC
     LIMIT 24`,
    [monitor.id]
  );

  const recentChecks = recentChecksResult.rows
    .map((row) => rowToCheck(row))
    .reverse();

  const metrics = calculateSlaMetrics({
    totalChecks: toNumber(summary.total_checks, 0),
    successfulChecks: toNumber(summary.successful_checks, 0),
    averageResponseTimeMs: toNumber(summary.avg_response_time_ms, 0),
    failedChecks: toNumber(summary.failed_checks, 0),
    latencyBreachChecks: toNumber(summary.latency_breach_checks, 0),
    slaTarget: monitor.slaTarget,
    checkIntervalMinutes: monitor.checkIntervalMinutes,
    monthlyCostUsd: monitor.monthlyCostUsd,
    creditPerDowntimeMinuteUsd: monitor.creditPerDowntimeMinuteUsd
  });

  return {
    ...monitor,
    metrics,
    recentChecks
  };
}

function buildVendorReport(monitors: MonitorWithMetrics[]): VendorReportRow[] {
  const grouped = new Map<string, MonitorWithMetrics[]>();

  for (const monitor of monitors) {
    if (!grouped.has(monitor.provider)) {
      grouped.set(monitor.provider, []);
    }

    grouped.get(monitor.provider)?.push(monitor);
  }

  const rows: VendorReportRow[] = [];

  for (const [provider, providerMonitors] of grouped.entries()) {
    const monitorCount = providerMonitors.length;
    const averageUptimePercentage =
      providerMonitors.reduce((sum, monitor) => sum + monitor.metrics.uptimePercentage, 0) /
      Math.max(monitorCount, 1);

    const averageResponseTimeMs =
      providerMonitors.reduce(
        (sum, monitor) => sum + monitor.metrics.averageResponseTimeMs,
        0
      ) / Math.max(monitorCount, 1);

    const estimatedCreditUsd = providerMonitors.reduce(
      (sum, monitor) => sum + monitor.metrics.estimatedCreditUsd,
      0
    );

    const breachedMonitors = providerMonitors.filter(
      (monitor) => monitor.metrics.isBreaching
    ).length;

    rows.push({
      provider,
      monitorCount,
      averageUptimePercentage: Number(averageUptimePercentage.toFixed(3)),
      averageResponseTimeMs: Number(averageResponseTimeMs.toFixed(0)),
      estimatedCreditUsd: Number(estimatedCreditUsd.toFixed(2)),
      breachedMonitors
    });
  }

  return rows.sort((a, b) => b.estimatedCreditUsd - a.estimatedCreditUsd);
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  await ensureDatabase();
  const monitors = await listMonitors();
  const monitorSnapshots = await Promise.all(monitors.map((monitor) => buildMonitorMetrics(monitor)));

  const activeAlertsResult = await query(
    `SELECT *
     FROM alerts
     WHERE resolved_at IS NULL
     ORDER BY triggered_at DESC
     LIMIT 50`
  );

  const alerts = activeAlertsResult.rows.map((row) => rowToAlert(row));

  return {
    monitors: monitorSnapshots,
    alerts,
    vendorReport: buildVendorReport(monitorSnapshots),
    generatedAt: new Date().toISOString()
  };
}

export function startMonitoringScheduler() {
  if (schedulerGlobal.__slaCronStarted) {
    return;
  }

  const cronExpression = process.env.MONITOR_CRON || "*/2 * * * *";

  if (!cron.validate(cronExpression)) {
    return;
  }

  cron.schedule(cronExpression, () => {
    void runDueMonitorChecks();
  });

  schedulerGlobal.__slaCronStarted = true;
}
