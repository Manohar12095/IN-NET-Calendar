import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import {
  COMPANY_NAME,
  LEGAL_LAST_UPDATED,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
} from "@/lib/commercial/legal";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";

export function LegalPageLayout({
  title,
  subtitle,
  lastUpdated = LEGAL_LAST_UPDATED,
  contactEmail = SUPPORT_EMAIL,
  contactLabel = "Contact us",
  children,
}: {
  title: string;
  subtitle?: string;
  lastUpdated?: string;
  contactEmail?: string;
  contactLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader appName={PRODUCT_NAME} />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <Link
              href="/"
              prefetch={false}
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {PRODUCT_NAME}
            </Link>
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {PRODUCT_NAME} by {COMPANY_NAME} · Last updated {lastUpdated}
            </p>
            {subtitle ? (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
          <a
            href={`mailto:${contactEmail}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
          >
            <Mail className="h-4 w-4" />
            {contactLabel}
          </a>
        </div>
        <div className="space-y-5 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
      </main>
      <PublicSiteFooter />
    </div>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2.5 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <div className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
      {children}
    </ul>
  );
}
