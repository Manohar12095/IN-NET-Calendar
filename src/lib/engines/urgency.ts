import type {
  TaskStatus,
  UrgencyLevel,
  UrgencyThresholdsConfig,
} from "@/types/database";

export const DEFAULT_URGENCY_THRESHOLDS: UrgencyThresholdsConfig = {
  emergencyHours: 6,
  highHours: 24,
  mediumHours: 72,
};

export const URGENCY_ORDER: Record<UrgencyLevel, number> = {
  emergency: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const TIERS: UrgencyLevel[] = ["low", "medium", "high", "emergency"];

function bumpTier(level: UrgencyLevel, steps = 1): UrgencyLevel {
  const index = TIERS.indexOf(level);
  const nextIndex = Math.min(TIERS.length - 1, Math.max(0, index + steps));
  return TIERS[nextIndex] ?? level;
}

export interface DynamicUrgencyInput {
  dueAt: string | null;
  now?: Date;
  importance: boolean;
  carriedCount: number;
  postponedCount?: number;
  status: TaskStatus;
  currentUrgency: UrgencyLevel;
  urgencyIsManual: boolean;
  thresholds?: UrgencyThresholdsConfig;
}

export interface DynamicUrgencyResult {
  urgency: UrgencyLevel;
  score: number;
  reason: string;
  factors: string[];
}

export function computeDynamicUrgency({
  dueAt,
  now = new Date(),
  importance,
  carriedCount,
  postponedCount = 0,
  status,
  currentUrgency,
  urgencyIsManual,
  thresholds = DEFAULT_URGENCY_THRESHOLDS,
}: DynamicUrgencyInput): DynamicUrgencyResult {
  if (urgencyIsManual) {
    return {
      urgency: currentUrgency,
      score: URGENCY_ORDER[currentUrgency] * 25,
      reason: "Manual urgency override locked by user",
      factors: ["Manual override"],
    };
  }

  if (status === "completed" || status === "cancelled") {
    return {
      urgency: currentUrgency,
      score: 0,
      reason: `Task is ${status}`,
      factors: [status],
    };
  }

  const factors: string[] = [];
  let level: UrgencyLevel = "low";

  if (dueAt) {
    const dueMs = new Date(dueAt).getTime();
    const hoursRemaining = (dueMs - now.getTime()) / 3_600_000;

    if (hoursRemaining < 0) {
      const overdueHours = Math.abs(hoursRemaining);
      if (overdueHours >= 24) {
        level = "emergency";
        factors.push(`Overdue by ${Math.floor(overdueHours)}h`);
      } else {
        level = "high";
        factors.push(`Overdue by ${Math.max(1, Math.round(overdueHours))}h`);
      }
    } else if (hoursRemaining <= thresholds.emergencyHours) {
      level = "emergency";
      factors.push(`Due in ${Math.max(0.1, Number(hoursRemaining.toFixed(1)))}h`);
    } else if (hoursRemaining <= thresholds.highHours) {
      level = "high";
      factors.push(`Due within ${Math.ceil(hoursRemaining)}h`);
    } else if (hoursRemaining <= thresholds.mediumHours) {
      level = "medium";
      factors.push(`Due within ${Math.ceil(hoursRemaining / 24)}d`);
    } else {
      level = "low";
      factors.push(`Due in ${Math.ceil(hoursRemaining / 24)}d`);
    }
  } else {
    factors.push("No deadline");
  }

  if (importance) {
    level = bumpTier(level, 1);
    factors.push("Flagged important");
  }

  const totalDeferrals = carriedCount + postponedCount;
  if (carriedCount >= 4 || totalDeferrals >= 5) {
    level = "emergency";
    factors.push(`Carried/postponed ${totalDeferrals}×`);
  } else if (carriedCount >= 2 || totalDeferrals >= 2) {
    level = bumpTier(level, 1);
    if (carriedCount > 0) factors.push(`Carried ${carriedCount}×`);
    if (postponedCount > 0) factors.push(`Postponed ${postponedCount}×`);
  } else if (carriedCount === 1) {
    factors.push("Carried 1×");
  }

  return {
    urgency: level,
    score: URGENCY_ORDER[level] * 25 + Math.min(24, totalDeferrals * 4 + (importance ? 5 : 0)),
    reason: factors.join(" · "),
    factors,
  };
}
