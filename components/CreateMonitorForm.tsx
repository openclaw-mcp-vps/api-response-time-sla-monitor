"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CreateMonitorFormProps {
  onCreated: () => Promise<void>;
}

export function CreateMonitorForm({ onCreated }: CreateMonitorFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 md:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setSubmitting(true);
        setMessage(null);
        setError(null);

        const formData = new FormData(event.currentTarget);
        const body = {
          name: String(formData.get("name") || ""),
          provider: String(formData.get("provider") || ""),
          url: String(formData.get("url") || ""),
          checkIntervalMinutes: Number(formData.get("checkIntervalMinutes") || 5),
          slaTarget: Number(formData.get("slaTarget") || 99.9),
          monthlyCostUsd: Number(formData.get("monthlyCostUsd") || 0),
          creditPerDowntimeMinuteUsd: Number(
            formData.get("creditPerDowntimeMinuteUsd") || 0
          ),
          latencyBudgetMs: Number(formData.get("latencyBudgetMs") || 1000),
          timeoutMs: Number(formData.get("timeoutMs") || 5000)
        };

        try {
          const response = await fetch("/api/monitors", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
          });

          const data = (await response.json()) as { message?: string };

          if (!response.ok) {
            setError(data.message || "Unable to create monitor.");
            setSubmitting(false);
            return;
          }

          setMessage("Monitor created and first check executed.");
          event.currentTarget.reset();
          await onCreated();
        } catch {
          setError("Unexpected error while creating monitor.");
        } finally {
          setSubmitting(false);
        }
      }}
    >
      <div className="md:col-span-2">
        <h3 className="text-base font-semibold text-slate-100">Add API Monitor</h3>
        <p className="text-sm text-slate-400">
          Configure each dependency with SLA target and cost impact settings.
        </p>
      </div>

      <Input name="name" required placeholder="Payments API" />
      <Input name="provider" required placeholder="Stripe" />
      <Input name="url" required type="url" placeholder="https://api.example.com/health" className="md:col-span-2" />

      <Input
        name="checkIntervalMinutes"
        type="number"
        min={1}
        defaultValue={5}
        placeholder="Check interval (minutes)"
      />
      <Input
        name="slaTarget"
        type="number"
        min={90}
        max={100}
        step="0.01"
        defaultValue={99.9}
        placeholder="SLA target %"
      />
      <Input
        name="monthlyCostUsd"
        type="number"
        min={0}
        step="0.01"
        defaultValue={0}
        placeholder="Monthly vendor cost ($)"
      />
      <Input
        name="creditPerDowntimeMinuteUsd"
        type="number"
        min={0}
        step="0.01"
        defaultValue={0}
        placeholder="Credit per downtime minute ($)"
      />
      <Input
        name="latencyBudgetMs"
        type="number"
        min={50}
        defaultValue={1000}
        placeholder="Latency budget (ms)"
      />
      <Input
        name="timeoutMs"
        type="number"
        min={500}
        defaultValue={5000}
        placeholder="Request timeout (ms)"
      />

      <div className="md:col-span-2 flex flex-col gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating monitor..." : "Create Monitor"}
        </Button>
        {message ? <p className="text-sm text-emerald-300">{message}</p> : null}
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      </div>
    </form>
  );
}
