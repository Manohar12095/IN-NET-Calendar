import { PhasePreviewCard } from "@/components/shared/PhasePreviewCard";

export default function TodayPage() {
  return (
    <PhasePreviewCard
      title="Today"
      phase="Phase 2"
      description="Tasks due today sorted by urgency with remaining, completed, and overdue counters will appear here in Phase 2."
    />
  );
}
