import { differenceInMinutes, endOfMonth, startOfMonth } from "date-fns";

import type { SlaMetrics } from "@/types/monitor";

interface SlaCalculationInput {
  totalChecks: number;
  successfulChecks: number;
  averageResponseTimeMs: number;
  failedChecks: number;
  latencyBreachChecks: number;
  slaTarget: number;
  checkIntervalMinutes: number;
  monthlyCostUsd: number;
  creditPerDowntimeMinuteUsd: number;
}

function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function calculateSlaMetrics(input: SlaCalculationInput): SlaMetrics {
  const {
    totalChecks,
    successfulChecks,
    averageResponseTimeMs,
    failedChecks,
    latencyBreachChecks,
    slaTarget,
    checkIntervalMinutes,
    monthlyCostUsd,
    creditPerDowntimeMinuteUsd
  } = input;

  const uptimePercentage =
    totalChecks > 0 ? (successfulChecks / totalChecks) * 100 : 100;

  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const monthMinutes = Math.max(differenceInMinutes(monthEnd, monthStart), 1);

  const allowedDowntimeMinutes =
    ((100 - Math.min(Math.max(slaTarget, 0), 100)) / 100) * monthMinutes;

  const actualDowntimeMinutes = failedChecks * Math.max(checkIntervalMinutes, 1);
  const breachMinutes = Math.max(0, actualDowntimeMinutes - allowedDowntimeMinutes);

  const downtimeCreditUsd = breachMinutes * Math.max(creditPerDowntimeMinuteUsd, 0);
  const monthlyImpactUsd =
    (Math.max(slaTarget - uptimePercentage, 0) / 100) * Math.max(monthlyCostUsd, 0);

  const estimatedCreditUsd = downtimeCreditUsd + monthlyImpactUsd;
  const isBreaching = uptimePercentage < slaTarget || breachMinutes > 0;

  return {
    uptimePercentage: round(uptimePercentage, 3),
    averageResponseTimeMs: round(averageResponseTimeMs, 0),
    allowedDowntimeMinutes: round(allowedDowntimeMinutes, 2),
    actualDowntimeMinutes: round(actualDowntimeMinutes, 2),
    breachMinutes: round(breachMinutes, 2),
    failedChecks,
    totalChecks,
    latencyBreachChecks,
    estimatedCreditUsd: round(estimatedCreditUsd, 2),
    isBreaching
  };
}
