import Link from "next/link";
import { cookies } from "next/headers";
import { Activity, AlertTriangle, ReceiptText, ShieldCheck } from "lucide-react";

import { readAccessCookieValue, ACCESS_COOKIE } from "@/lib/auth";
import { UnlockAccessForm } from "@/components/UnlockAccessForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const problemPoints = [
  "You pay for premium API plans but cannot prove SLA violations.",
  "Latency spikes slip by because provider dashboards hide short incidents.",
  "Finance teams never see the true cost of degraded third-party APIs."
];

const solutionPoints = [
  {
    title: "Continuous Endpoint Checks",
    body: "Ping every dependency on a schedule you control, with per-endpoint timeout and expected status rules.",
    icon: Activity
  },
  {
    title: "Breach Cost Modeling",
    body: "Convert downtime and slow responses into estimated credit value so every incident has an accountable dollar impact.",
    icon: AlertTriangle
  },
  {
    title: "Vendor-Ready Exports",
    body: "Generate monthly provider reports that support service credit claims without manual spreadsheet work.",
    icon: ReceiptText
  }
];

const faqs = [
  {
    q: "How does access unlock after payment?",
    a: "After Stripe checkout completes, send events to the webhook endpoint in this app. Enter the same checkout email to unlock the dashboard cookie instantly."
  },
  {
    q: "What should I monitor first?",
    a: "Start with payment APIs, auth APIs, and customer-facing data APIs where slowdowns directly affect conversion or support load."
  },
  {
    q: "Does this work with external cron jobs?",
    a: "Yes. Trigger /api/ping from your scheduler every minute for consistent checks in serverless deployments."
  }
];

export default async function HomePage() {
  const cookieStore = await cookies();
  const accessEmail = readAccessCookieValue(cookieStore.get(ACCESS_COOKIE)?.value);
  const paymentLink = process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK as string;

  return (
    <main className="min-h-screen">
      <section className="mx-auto flex max-w-6xl flex-col gap-10 px-6 pb-20 pt-16 sm:px-10">
        <div className="stagger-in rounded-2xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur md:p-12">
          <p className="font-[var(--font-ibm-plex-mono)] text-xs uppercase tracking-[0.25em] text-sky-300">
            API Monitoring · SLA Intelligence
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight text-slate-50 md:text-6xl">
            Monitor API SLA breaches across providers and claim back lost margin.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-300">
            API Response Time SLA Monitor tracks uptime and latency for every dependency,
            quantifies breach cost, and gives your team concrete evidence for vendor
            credit negotiations.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <a href={paymentLink} target="_blank" rel="noreferrer">
                Buy for $15/month
              </a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/dashboard">Open Dashboard</Link>
            </Button>
          </div>
          <p className="mt-3 text-sm text-slate-400">
            Built for DevOps and backend teams running multiple external APIs.
          </p>
          {accessEmail ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Dashboard unlocked for {accessEmail}
            </p>
          ) : (
            <UnlockAccessForm />
          )}
        </div>

        <section id="problem" className="grid gap-4 md:grid-cols-3">
          {problemPoints.map((point, index) => (
            <Card key={point} className="stagger-in" style={{ animationDelay: `${index * 70}ms` }}>
              <CardHeader>
                <CardTitle className="text-base text-rose-300">Problem</CardTitle>
                <CardDescription className="text-sm leading-relaxed text-slate-300">
                  {point}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>

        <section id="solution" className="grid gap-4 md:grid-cols-3">
          {solutionPoints.map((item, index) => (
            <Card key={item.title} className="stagger-in" style={{ animationDelay: `${index * 90}ms` }}>
              <CardHeader>
                <item.icon className="h-5 w-5 text-sky-300" />
                <CardTitle className="pt-3">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-300">{item.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section id="pricing" className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
          <h2 className="text-2xl font-semibold text-slate-100">Pricing</h2>
          <p className="mt-3 text-slate-300">
            One plan: <span className="font-semibold text-sky-300">$15/month</span> for
            unlimited monitors, SLA breach costing, and vendor report exports.
          </p>
          <p className="mt-2 text-sm text-slate-400">
            The Stripe-hosted checkout opens in a new tab and grants dashboard access after
            webhook confirmation.
          </p>
          <Button asChild className="mt-6" size="lg">
            <a href={paymentLink} target="_blank" rel="noreferrer">
              Start Monitoring Now
            </a>
          </Button>
        </section>

        <section id="faq" className="space-y-3">
          <h2 className="text-2xl font-semibold text-slate-100">FAQ</h2>
          {faqs.map((faq) => (
            <Card key={faq.q}>
              <CardHeader>
                <CardTitle className="text-base">{faq.q}</CardTitle>
                <CardDescription className="text-sm leading-relaxed text-slate-300">
                  {faq.a}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </section>
      </section>
    </main>
  );
}
