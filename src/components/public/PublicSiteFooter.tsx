import Link from "next/link";
import { Calendar, Mail, ShieldCheck } from "lucide-react";
import {
  COMPANY_NAME,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
} from "@/lib/commercial/legal";
import { ConsentAnalyticsTracker } from "@/components/public/ConsentAnalyticsTracker";
import { CookiePreferencesButton } from "@/components/public/CookiePreferencesButton";

const PRODUCT_LINKS = [
  { href: "/pricing", label: "Pricing & plans" },
  { href: "/faq", label: "FAQ" },
  { href: "/blog", label: "Blog & guides" },
  { href: "/docs", label: "API & MCP docs" },
  { href: "/status", label: "Service status" },
];

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/refund-policy", label: "Refund & Cancellation" },
  { href: "/acceptable-use", label: "Acceptable Use" },
];

const COMPANY_LINKS = [
  { href: "/contact", label: "Contact & support" },
  { href: "/support", label: "Support & SLA" },
  { href: "/security", label: "Security & trust" },
];

export function PublicSiteFooter({
  appName = PRODUCT_NAME,
  companyName = COMPANY_NAME,
  cookieConsentEnabled = true,
}: {
  appName?: string;
  companyName?: string;
  cookieConsentEnabled?: boolean;
}) {
  return (
    <>
      <footer className="mt-16 border-t border-border/70 bg-background py-10 text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <Link
                href="/"
                className="inline-flex items-center gap-2 font-semibold text-foreground"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Calendar className="h-4 w-4" />
                </span>
                {appName}
              </Link>
              <p className="leading-relaxed">
                AI-connected global calendar and planning platform for regional
                festivals, holidays, tasks, reminders and developer workflows.
              </p>
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Operated by {companyName}, India
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Product
              </p>
              <ul className="space-y-1.5">
                {PRODUCT_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-foreground">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Legal
              </p>
              <ul className="space-y-1.5">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-foreground">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Company
              </p>
              <ul className="space-y-1.5">
                {COMPANY_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-foreground">
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="inline-flex items-center gap-1.5 hover:text-foreground"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {SUPPORT_EMAIL}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {companyName}. {appName} and related
              materials are operated by {companyName}. Currently free to use —
              no payment required.
            </p>
            <CookiePreferencesButton
              showIcon
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            />
          </div>
        </div>
      </footer>
      <ConsentAnalyticsTracker cookieConsentEnabled={cookieConsentEnabled} />
    </>
  );
}
