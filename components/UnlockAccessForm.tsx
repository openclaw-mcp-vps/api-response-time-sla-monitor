"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function UnlockAccessForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email })
      });

      const data = (await response.json()) as { message?: string };

      if (!response.ok) {
        setStatus("error");
        setMessage(data.message || "Unable to verify purchase for this email.");
        return;
      }

      setStatus("success");
      setMessage("Access unlocked. Redirecting to dashboard...");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setStatus("error");
      setMessage("The unlock check failed. Please retry in a moment.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
      <label htmlFor="unlock-email" className="text-sm font-medium text-slate-300">
        Enter the email used at Stripe checkout
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="unlock-email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@company.com"
          className="sm:max-w-xs"
        />
        <Button type="submit" variant="outline" disabled={status === "loading"}>
          {status === "loading" ? "Checking..." : "Unlock Dashboard"}
        </Button>
      </div>
      {message ? (
        <p
          className={`text-sm ${
            status === "error" ? "text-rose-300" : "text-emerald-300"
          }`}
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
