"use client";

import { useEffect } from "react";
import { AppErrorState } from "@/components/shared/ErrorBoundary";

export default function AppSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App route error:", error);
  }, [error]);

  const message =
    process.env.NODE_ENV === "development" && error.message
      ? error.message
      : "Something unexpected went wrong in this workspace.";

  return (
    <AppErrorState
      title="Something went wrong in this workspace"
      message={message}
      onRetry={reset}
    />
  );
}
