import { CircleAlert, CircleArrowUp, CircleCheck, Info, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TONE } from "@/components/status-colors";
import { cn } from "@/lib/utils";
import type { OverallLabel } from "@/lib/resume-review/report-schema";
import type { CheckLabel } from "@/lib/resume-review/types";

// Same colors as the match report: sage is good, amber worth a look, rust a problem to fix.
// Each pairs with a circled icon, not the rating dot: an empty dot reads as
// "absent", which is neutral, and these are problems to act on.
export const CHECK_LABELS: Record<CheckLabel, { label: string; className: string; icon: LucideIcon }> = {
  good: { label: "Good", className: TONE.good, icon: CircleCheck },
  could_improve: { label: "Could improve", className: TONE.partial, icon: CircleArrowUp },
  fix: { label: "Fix this", className: TONE.problem, icon: CircleAlert },
  info: { label: "Information", className: TONE.info, icon: Info },
};

export const OVERALL_LABELS: Record<
  OverallLabel,
  { label: string; className: string; icon: LucideIcon; meaning: string }
> = {
  ready: {
    label: "Ready to send",
    className: TONE.good,
    icon: CircleCheck,
    meaning: "Nothing serious to fix. The suggestions below are polish.",
  },
  few_fixes: {
    label: "A few fixes",
    className: TONE.partial,
    icon: CircleArrowUp,
    meaning: "A few changes would make this resume noticeably stronger.",
  },
  needs_work: {
    label: "Needs work",
    className: TONE.problem,
    icon: CircleAlert,
    meaning: "Several problems could cost you interviews. Start with the fixes at the top.",
  },
};

export function LabelBadge({ label, className }: { label: CheckLabel; className?: string }) {
  const style = CHECK_LABELS[label];
  return (
    <Badge variant="outline" className={cn("border-none", style.className, className)}>
      <style.icon aria-hidden />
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
        size === "lg" ? "gap-2 px-3 py-1 text-base" : "gap-1 px-2 py-0.5 text-xs",
        style.className,
      )}
    >
      <style.icon className={cn("shrink-0", size === "lg" ? "size-4" : "size-3")} aria-hidden />
      {style.label}
    </span>
  );
}
