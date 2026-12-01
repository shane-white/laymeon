import { Archive, Bookmark, MessagesSquare, Send, type LucideIcon } from "lucide-react";

/**
 * Each status pairs its word with an icon for what happened: saved, sent,
 * talking, archived. Not the rating dot, so a status never reads as a match rating.
 */
export const JOB_STATUSES = [
  { value: "interested", label: "Interested", icon: Bookmark },
  { value: "applied", label: "Applied", icon: Send },
  { value: "interviewing", label: "Interviewing", icon: MessagesSquare },
  { value: "closed", label: "Closed", icon: Archive },
] as const satisfies readonly { value: string; label: string; icon: LucideIcon }[];

export type JobStatus = (typeof JOB_STATUSES)[number]["value"];

const statusValues: readonly string[] = JOB_STATUSES.map((s) => s.value);

export function isJobStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && statusValues.includes(value);
}

/** The status's entry in JOB_STATUSES, or undefined for a value that isn't a Job status. */
function findStatus(status: string): (typeof JOB_STATUSES)[number] | undefined {
  return JOB_STATUSES.find((s) => s.value === status);
}

export function statusLabel(status: string): string {
  return findStatus(status)?.label ?? status;
}

/** The status's icon, or undefined for a value that isn't a Job status. */
export function statusIcon(status: string): LucideIcon | undefined {
  return findStatus(status)?.icon;
}

/**
 * Job status colors: their own mapping, not the rating tones in
 * src/components/status-colors.ts, so a status never reads as a match rating.
 * The stages walk the palette's cool-to-warm line: Interested is cyan (noted),
 * Applied is sage (sent), Interviewing is amber (live), and Closed steps back
 * to neutral. Each pairs the parchment ink color with the navy color, and the
 * label and icon always show alongside. DESIGN.md lists the same mapping.
 */
const STATUS_COLORS: Record<JobStatus, { fill: string; text: string }> = {
  interested: { fill: "bg-cyan/15", text: "text-cyan-ink dark:text-cyan" },
  applied: { fill: "bg-sage/15", text: "text-sage-ink dark:text-sage" },
  interviewing: { fill: "bg-amber/15", text: "text-rust-ink dark:text-amber" },
  closed: { fill: "bg-muted", text: "text-muted-foreground" },
};

/** Badge fill and text per status. */
export const statusColors: Record<string, string> = Object.fromEntries(
  JOB_STATUSES.map((s) => [s.value, `${STATUS_COLORS[s.value].fill} ${STATUS_COLORS[s.value].text}`]),
);

/** Text color per status, for its icon outside the badge, such as in menu rows. */
export const statusTextColors: Record<string, string> = Object.fromEntries(
  JOB_STATUSES.map((s) => [s.value, STATUS_COLORS[s.value].text]),
);
