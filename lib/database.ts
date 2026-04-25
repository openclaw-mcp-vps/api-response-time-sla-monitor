import { Pool, type QueryResultRow } from "pg";

type GlobalWithDb = typeof globalThis & {
  __slaPool?: Pool;
  __slaDbInitialized?: boolean;
};

const globalDb = globalThis as GlobalWithDb;

function getPool() {
  if (globalDb.__slaPool) {
    return globalDb.__slaPool;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to run the SLA monitor.");
  }

  globalDb.__slaPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl:
      process.env.NODE_ENV === "production"
        ? {
            rejectUnauthorized: false
          }
        : undefined
  });

  return globalDb.__slaPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
) {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export async function ensureDatabase() {
  if (globalDb.__slaDbInitialized) {
    return;
  }

  await query(`
    CREATE TABLE IF NOT EXISTS monitors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider TEXT NOT NULL,
      url TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'GET',
      headers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      expected_status INTEGER NOT NULL DEFAULT 200,
      timeout_ms INTEGER NOT NULL DEFAULT 5000,
      check_interval_minutes INTEGER NOT NULL DEFAULT 5,
      sla_target NUMERIC(5,2) NOT NULL DEFAULT 99.90,
      monthly_cost_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
      credit_per_downtime_minute_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
      latency_budget_ms INTEGER NOT NULL DEFAULT 1000,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_checked_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS monitor_checks (
      id TEXT PRIMARY KEY,
      monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
      checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      response_time_ms INTEGER,
      status_code INTEGER,
      success BOOLEAN NOT NULL,
      error_message TEXT
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
      severity TEXT NOT NULL,
      message TEXT NOT NULL,
      triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS entitlements (
      email TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      customer_id TEXT,
      checkout_session_id TEXT,
      purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ
    );

    CREATE INDEX IF NOT EXISTS idx_monitor_checks_monitor_checked_at
      ON monitor_checks(monitor_id, checked_at DESC);

    CREATE INDEX IF NOT EXISTS idx_monitors_last_checked_at
      ON monitors(last_checked_at);

    CREATE INDEX IF NOT EXISTS idx_alerts_active
      ON alerts(monitor_id, severity)
      WHERE resolved_at IS NULL;
  `);

  globalDb.__slaDbInitialized = true;
}

export function toNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
