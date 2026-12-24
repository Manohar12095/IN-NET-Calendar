import Link from "next/link";
import { Calendar, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PublicSiteHeader({
  appName = "IN NET Calendar",
  lang = "en",
  showLanguageToggle = false,
}: {
  appName?: string;
  lang?: "en" | "ta";
  showLanguageToggle?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 font-semibold text-foreground">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Calendar className="h-5 w-5" />
          </span>
          <span>{appName}</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <Link href="/pricing" className="hover:text-foreground">
            {lang === "ta" ? "விலை" : "Pricing"}
          </Link>
          <Link href="/blog" className="hover:text-foreground">
            {lang === "ta" ? "வலைப்பதிவு" : "Blog"}
          </Link>
          <Link href="/faq" className="hover:text-foreground">
            {lang === "ta" ? "கேள்விகள்" : "FAQ"}
          </Link>
          <Link href="/contact" className="hover:text-foreground">
            {lang === "ta" ? "தொடர்பு" : "Contact"}
          </Link>
          <Link href="/docs" className="hover:text-foreground">
            {lang === "ta" ? "API ஆவணம்" : "API Docs"}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {showLanguageToggle ? (
            <Link
              href={lang === "ta" ? "?lang=en" : "?lang=ta"}
              className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === "ta" ? "EN" : "தமிழ்"}
            </Link>
          ) : null}
          <Link href="/login">
            <Button size="sm">
              {lang === "ta" ? "உள்நுழைக" : "Sign In"}
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
