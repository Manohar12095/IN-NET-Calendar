"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/components/integrations/shared";
import type { IntegrationActivity } from "@/lib/integrations/types";

const FILTERS: Array<{ id: string; label: string }> = [
  { id: "all", label: "All" },
  { id: "inbound", label: "Inbound" },
  { id: "outbound", label: "Outbound" },
  { id: "link", label: "Linking" },
  { id: "test", label: "Tests" },
  { id: "sync", label: "Sync" },
  { id: "system", label: "System" },
];

function activityIcon(status: IntegrationActivity["status"]) {
  switch (status) {
    case "ok":
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
    case "error":
      return <AlertTriangle className="h-3.5 w-3.5 text-destructive" />;
    default:
      return <Info className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

export function ActivityPanel({
  activity,
  onRefresh,
}: {
  activity: IntegrationActivity[];
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const filtered =
    filter === "all"
      ? activity
      : activity.filter((entry) => entry.type === filter);

  async function refresh(): Promise<void> {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Activity log
          </h2>
          <p className="text-sm text-muted-foreground">
            The latest {activity.length} inbound, outbound, linking, test and
            sync events across all connections and projects.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshing}
          onClick={() => void refresh()}
        >
          <RefreshCw
            className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              filter === item.id
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <ScrollText className="h-5 w-5" />
            No activity yet for this filter.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {filtered.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 px-4 py-3 text-xs"
              >
                <span className="mt-0.5 shrink-0">
                  {activityIcon(entry.status)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-foreground">
                      {entry.summary}
                    </span>
                    <Badge variant="muted" className="text-[10px]">
                      {entry.provider}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {entry.type}
                    </Badge>
                  </div>
                  {entry.detail ? (
                    <p className="mt-0.5 break-words text-muted-foreground">
                      {entry.detail}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
                  {formatDateTime(entry.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
