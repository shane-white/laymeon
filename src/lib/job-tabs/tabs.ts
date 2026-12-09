import type { UserJob } from "@/hooks/use-jobs";

export const TAB_KEYS = [
  "description",
  // The Resume Match tab; the key stays so tabs saved in localStorage still open.
  "match_analysis",
  // The Tailoring view; the key stays so tabs saved in localStorage still open.
  "resume_suggestions",
  // The Cover Letter tab; the key stays so tabs saved in localStorage still open.
  "cover_letter_suggestions",
  "interview_prep",
  "notes",
] as const;

export type TabKey = (typeof TAB_KEYS)[number];

/** Tab keys saved in localStorage before a tab was renamed, and the tab each one is now. */
const RENAMED_TABS: Record<string, TabKey> = { interview_suggestions: "interview_prep" };

type JobContent = Pick<
  UserJob,
  | "match_rating"
  | "interview_suggestions"
  | "has_interview_prep"
  | "has_letter_plan"
  | "notes"
>;

function hasText(value: string | null | undefined): boolean {
  return !!value && value.trim().length > 0;
}

/** Tabs whose saved content should show even if never opened in this browser, in tab-menu order. */
export function getTabsWithContent(job: JobContent): TabKey[] {
  const tabs: TabKey[] = [];
  if (job.match_rating) tabs.push("match_analysis");
  if (hasText(job.interview_suggestions) || job.has_interview_prep) tabs.push("interview_prep");
  if (job.has_letter_plan) tabs.push("cover_letter_suggestions");
  if (hasText(job.notes)) tabs.push("notes");
  return tabs;
}

/** Description, then the three Stops of the Route, in order. They show on every Job and can't be closed. */
export const ROUTE_TABS = ["description", "match_analysis", "resume_suggestions", "interview_prep"] as const satisfies readonly TabKey[];

/** Tabs added with +. They can be closed; closing one only hides it on this device. */
export const EXTRA_TABS = ["cover_letter_suggestions", "notes"] as const satisfies readonly TabKey[];
export type ExtraTabKey = (typeof EXTRA_TABS)[number];

export function isClosable(tab: TabKey): tab is ExtraTabKey {
  return (EXTRA_TABS as readonly TabKey[]).includes(tab);
}

/**
 * Open tabs for a job: Description and the three Stops, then the extra tabs
 * remembered in this browser (in their stored order), then any extra tab
 * with saved content that wasn't closed on this device.
 */
export function getInitialTabs(job: JobContent, storedTabs: TabKey[] | null, closedTabs: ExtraTabKey[]): TabKey[] {
  const tabs: TabKey[] = [...ROUTE_TABS];
  const withContent = getTabsWithContent(job).filter((tab) => !closedTabs.includes(tab as ExtraTabKey));
  for (const tab of [...(storedTabs ?? []), ...withContent]) {
    if (isClosable(tab) && !tabs.includes(tab)) tabs.push(tab);
  }
  return tabs;
}

/** The extra tabs closed on this device, with `tab` added once. */
export function withTabClosed(closed: ExtraTabKey[], tab: ExtraTabKey): ExtraTabKey[] {
  return closed.includes(tab) ? closed : [...closed, tab];
}

/** The extra tabs closed on this device, without `tab`, which was added again. */
export function withTabAdded(closed: ExtraTabKey[], tab: TabKey): ExtraTabKey[] {
  return closed.filter((t) => t !== tab);
}

/** A list saved in localStorage as JSON, or null when there's none or it can't be read. */
function parseStoredList(stored: string | null): unknown[] | null {
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The extra tabs closed on this device (as stored in localStorage). Anything unreadable counts as none. */
export function parseClosedTabs(stored: string | null): ExtraTabKey[] {
  return (parseStoredList(stored) ?? []).filter((tab): tab is ExtraTabKey => typeof tab === "string" && isClosable(tab as TabKey));
}

/**
 * The tabs saved in this browser for a Job (as stored in localStorage), or
 * null when there are none or they can't be read. A tab saved under an older
 * key opens as the tab it is now; unknown tabs are dropped.
 */
export function parseStoredTabs(stored: string | null): TabKey[] | null {
  const parsed = parseStoredList(stored);
  if (!parsed?.includes("description")) return null;
  return parsed.map((tab) => (typeof tab === "string" ? parseStoredTab(tab) : null)).filter((tab) => tab !== null);
}

/** The tab saved in this browser as the one last open on a Job, or null if there's none or it's unknown. */
export function parseStoredTab(stored: string | null): TabKey | null {
  if (!stored) return null;
  const tab = RENAMED_TABS[stored] ?? stored;
  return (TAB_KEYS as readonly string[]).includes(tab) ? (tab as TabKey) : null;
}

/**
 * The tab a Job opens on: a tab asked for from elsewhere (such as Prepare on
 * the Jobs list), then the tab last open on this Job in this browser, then
 * Match if the Job has a Match Report, otherwise Description.
 */
export function getOpeningTab({
  requested,
  last,
  hasMatchReport,
}: {
  requested: TabKey | null;
  last: TabKey | null;
  hasMatchReport: boolean;
}): TabKey {
  return requested ?? last ?? (hasMatchReport ? "match_analysis" : "description");
}
