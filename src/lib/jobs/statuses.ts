export const JOB_STATUSES = [
  { value: "interested", label: "Interested" },
  { value: "applied", label: "Applied" },
  { value: "interviewing", label: "Interviewing" },
  { value: "closed", label: "Closed" },
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number]["value"];

const statusValues: readonly string[] = JOB_STATUSES.map((s) => s.value);

export function isJobStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && statusValues.includes(value);
}

export function statusLabel(status: string): string {
  return JOB_STATUSES.find((s) => s.value === status)?.label ?? status;
}

/**
 * Job status colors: their own mapping, not the rating tones in
 * src/components/status-colors.ts, so a status never reads as a match rating.
 * The stages walk the palette's cool-to-warm line: Interested is cyan (noted),
 * Applied is sage (sent), Interviewing is amber (live), and Closed steps back
 * to neutral. Each pairs the parchment ink color with the navy color, and the
 * label always shows alongside. DESIGN.md lists the same mapping.
 */
const STATUS_COLORS: Record<JobStatus, { badge: string; dot: string }> = {
  interested: { badge: "bg-cyan/15 text-cyan-ink dark:text-cyan", dot: "bg-cyan" },
  applied: { badge: "bg-sage/15 text-sage-ink dark:text-sage", dot: "bg-sage" },
  interviewing: { badge: "bg-amber/15 text-rust-ink dark:text-amber", dot: "bg-amber" },
  closed: { badge: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
};

/** Badge fill and text per status. */
export const statusColors: Record<string, string> = Object.fromEntries(
  JOB_STATUSES.map((s) => [s.value, STATUS_COLORS[s.value].badge]),
);

/** Solid dot color per status, for compact indicators such as menu rows. */
export const statusDotColors: Record<string, string> = Object.fromEntries(
  JOB_STATUSES.map((s) => [s.value, STATUS_COLORS[s.value].dot]),
);
