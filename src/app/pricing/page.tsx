import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";
import { PricingPlans } from "@/components/public/PricingPlans";
import { Button } from "@/components/ui/button";
import { FREE_PLAN } from "@/lib/commercial/plans";

export const metadata: Metadata = {
  title: "Pricing & Plans",
  description:
    "IN NET Calendar is free to use: full calendar, tasks, reminders, AI planning, regional calendars and developer access in one free plan. No card required.",
};

const GETTING_STARTED = [
  {
    icon: UserPlus,
    title: "1. Create your free account",
    body: "Sign up with email or Google in under a minute. You accept our Terms of Service and Privacy Policy when you create an account.",
  },
  {
    icon: Sparkles,
    title: "2. Make the calendar yours",
    body: "Set your timezone and region, follow global and local holiday calendars, and organise tasks, reminders, urgency and quiet hours.",
  },
  {
    icon: ShieldCheck,
    title: "3. Connect only what you need",
    body: "Optionally enable browser push, ICS subscriptions, AI assistance or developer API/MCP access. You stay in control and can disconnect integrations at any time.",
  },
];

const INCLUDED = [
  "Regional holiday and festival catalogs with location-aware personalization",
  "Explicit consent controls for analytics, location and connected integrations",
  "Data export as JSON or ICS and self-service account deletion",
  "No advertising trackers and no sale of personal information",
  "Security hardening including TLS, access controls and audit trails",
];

const PRICING_FAQS = [
  {
    q: "Is IN NET Calendar really free?",
    a: "Yes. There is one Free plan at ₹0 with no credit card, no trial period and no hidden charges. Every feature listed on this page is included, subject to fair-use limits.",
  },
  {
    q: "Are there any paid plans?",
    a: "No. IN NET Calendar is currently offered free of charge and there are no paid tiers. If optional paid features are ever introduced, we will announce them clearly and update these pages before any charge; nothing on this page creates a payment obligation.",
  },
  {
    q: "Are there usage limits?",
    a: "AI requests, API/MCP calls, webhook deliveries and some integrations have fair-use rate limits so the service stays reliable for everyone. Normal personal use sits comfortably within these limits.",
  },
  {
    q: "Do I need a credit card?",
    a: "No. We do not collect card or bank details. You can start using IN NET Calendar immediately after creating an account.",
  },
  {
    q: "How do I get support?",
    a: "Email innetcreations@gmail.com or use our contact form. Our support target for the Free plan is a first response within 2 business days.",
  },
  {
    q: "Can I request a custom regional calendar or partnership?",
    a: "Yes. For institutions, event organisers, travel companies or developers, send us a message through the contact form and we will reply by email.",
  },
];

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20 space-y-6 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Free for everyone · No card required
          </span>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            Everything in IN NET Calendar. Free.
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground">
            Plan your days with global and regional calendars, smart tasks,
            reminders, AI assistance and developer access — all included in one
            free plan.
          </p>
          <p className="mx-auto max-w-2xl text-xs text-muted-foreground">
            No subscription, no card details and no advertising trackers. There
            are currently no paid tiers.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <PricingPlans />
        </section>

        <section className="border-y border-border/70 bg-muted/30 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold">How to get started</h2>
              <p className="mx-auto max-w-2xl text-sm text-muted-foreground">
                Three simple steps. No payment details and no sales call
                required.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {GETTING_STARTED.map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl border border-border bg-card p-6 space-y-3"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <step.icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-sm font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>
                Read our{" "}
                <Link href="/terms" className="font-medium text-primary underline underline-offset-2">
                  Terms of Service
                </Link>
                ,{" "}
                <Link href="/acceptable-use" className="font-medium text-primary underline underline-offset-2">
                  Acceptable Use Policy
                </Link>{" "}
                and{" "}
                <Link href="/support" className="font-medium text-primary underline underline-offset-2">
                  Support &amp; SLA
                </Link>
                .
              </span>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 grid gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Built into the free plan</h2>
            <ul className="space-y-3 text-sm text-muted-foreground">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Pricing questions</h2>
            <div className="space-y-3">
              {PRICING_FAQS.map((faq) => (
                <div
                  key={faq.q}
                  className="rounded-xl border border-border bg-card p-4 space-y-1"
                >
                  <h3 className="text-sm font-semibold text-foreground">{faq.q}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-8 text-center space-y-4">
            <h2 className="text-2xl font-bold">Ready to get organised?</h2>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground">
              Create your free IN NET Calendar account in under a minute, or
              reach out if you have a question, correction or partnership idea.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href={FREE_PLAN.ctaHref}>
                <Button>{FREE_PLAN.ctaLabel}</Button>
              </Link>
              <Link href="/contact">
                <Button variant="outline">
                  <MessageSquare className="mr-1.5 h-4 w-4" />
                  Contact support
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
