"use client";

import { useEffect } from "react";
import { AppErrorState } from "@/components/shared/ErrorBoundary";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  const message =
    process.env.NODE_ENV === "development" && error.message
      ? error.message
      : "Something unexpected went wrong while loading this page.";

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <AppErrorState
          title="Unable to load this page"
          message={message}
          onRetry={reset}
        />
      </div>
    </main>
  );
}
