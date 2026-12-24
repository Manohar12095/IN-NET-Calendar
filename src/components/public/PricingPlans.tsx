import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FREE_PLAN } from "@/lib/commercial/plans";

export function PricingPlans() {
  const plan = FREE_PLAN;

  return (
    <div id="plans" className="mx-auto max-w-xl">
      <div className="relative flex flex-col rounded-2xl border border-primary bg-card p-6 shadow-lg ring-1 ring-primary/20 sm:p-8">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
          Only plan · Free for everyone
        </span>

        <div className="space-y-1.5 text-center">
          <h2 className="text-xl font-bold text-foreground">{plan.name}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {plan.tagline}
          </p>
        </div>

        <div className="mt-6 space-y-1 text-center">
          <p className="text-4xl font-bold tracking-tight text-foreground">
            ₹{plan.priceInr}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {plan.priceNote}
          </p>
        </div>

        <ul className="mt-6 flex-1 space-y-2.5 text-sm text-muted-foreground">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 space-y-2">
          <Link href={plan.ctaHref} className="block">
            <Button className="w-full" size="lg">
              <Sparkles className="mr-1.5 h-4 w-4" />
              {plan.ctaLabel}
            </Button>
          </Link>
          <p className="text-center text-[11px] text-muted-foreground">
            {plan.supportTarget}
          </p>
        </div>
      </div>
    </div>
  );
}
