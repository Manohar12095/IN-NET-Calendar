import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/components/providers/AppProviders";
import { SPLINE_PRECONNECT_ORIGINS } from "@/lib/brand/spline-scenes";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-loaded",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "IN NET Calendar",
    template: "%s | IN NET Calendar",
  },
  description:
    "AI-connected global calendar & productivity platform — powered by IN NET CREATIONS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        {SPLINE_PRECONNECT_ORIGINS.flatMap((origin) => [
          <link
            key={`${origin}-preconnect`}
            rel="preconnect"
            href={origin}
            crossOrigin="anonymous"
          />,
          <link
            key={`${origin}-dns-prefetch`}
            rel="dns-prefetch"
            href={origin}
          />,
        ])}
      </head>
      <body className="min-h-screen font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
