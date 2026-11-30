import { Badge } from "@/components/ui/badge";
import { TONE } from "@/components/status-colors";
import { cn } from "@/lib/utils";
import type { OverallLabel } from "@/lib/resume-review/report-schema";
import type { CheckLabel } from "@/lib/resume-review/types";

// Same colors as the match report: sage is good, amber worth a look, rust a problem to fix.
export const CHECK_LABELS: Record<CheckLabel, { label: string; className: string }> = {
  good: { label: "Good", className: TONE.good },
  could_improve: { label: "Could improve", className: TONE.partial },
  fix: { label: "Fix this", className: TONE.problem },
  info: { label: "Information", className: TONE.info },
};

export const OVERALL_LABELS: Record<OverallLabel, { label: string; className: string; meaning: string }> = {
  ready: {
    label: "Ready to send",
    className: TONE.good,
    meaning: "Nothing serious to fix. The suggestions below are polish.",
  },
  few_fixes: {
    label: "A few fixes",
    className: TONE.partial,
    meaning: "A few changes would make this resume noticeably stronger.",
  },
  needs_work: {
    label: "Needs work",
    className: TONE.problem,
    meaning: "Several problems could cost you interviews. Start with the fixes at the top.",
  },
};

export function LabelBadge({ label, className }: { label: CheckLabel; className?: string }) {
  const style = CHECK_LABELS[label];
  return (
    <Badge variant="outline" className={cn("border-none", style.className, className)}>
      {style.label}
    </Badge>
  );
}

export function OverallBadge({ label, size = "sm" }: { label: OverallLabel; size?: "sm" | "lg" }) {
  const style = OVERALL_LABELS[label];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full font-semibold",
        size === "lg" ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs",
        style.className,
      )}
    >
      {style.label}
    </span>
  );
}
