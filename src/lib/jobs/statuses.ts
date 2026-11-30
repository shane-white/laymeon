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

export const statusColors: Record<string, string> = {
  interested: "bg-sage/15 text-sage-ink dark:text-sage",
  applied: "bg-amber/15 text-rust-ink dark:text-amber",
  interviewing: "bg-cyan/15 text-cyan-ink dark:text-cyan",
  closed: "bg-muted text-muted-foreground",
};

/** Solid dot color per status, for compact indicators such as menu rows. */
export const statusDotColors: Record<string, string> = {
  interested: "bg-sage",
  applied: "bg-amber",
  interviewing: "bg-cyan",
  closed: "bg-muted-foreground",
};
