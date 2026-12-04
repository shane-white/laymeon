/**
 * The sidebar's transit line: its stops (Jobs, Documents, Career Story), which
 * stop a path is on, and the trip the capsule makes when the stop changes.
 * Pure: the sidebar passes in the path and whether reduced motion is on.
 */

/** A color token from globals.css, used as `var(--<name>)`. */
type LineColor = "rust" | "sage" | "cyan";

export interface SidebarStop {
  key: "jobs" | "documents" | "career_story";
  /** The visible label and the link's name, as in the glossary. */
  label: string;
  path: string;
  /** The stop's line color: its active fill and the capsule's window. */
  color: LineColor;
  /** The icon's color on the stop's fill: parchment on rust, ink on sage and cyan. */
  onColor: "paper" | "ink";
}

/** The stops, in line order from the top. */
export const SIDEBAR_STOPS = [
  { key: "jobs", label: "Jobs", path: "/jobs", color: "rust", onColor: "paper" },
  { key: "documents", label: "Documents", path: "/documents", color: "sage", onColor: "ink" },
  { key: "career_story", label: "Career Story", path: "/profile", color: "cyan", onColor: "ink" },
] as const satisfies readonly SidebarStop[];

export type SidebarStopKey = SidebarStop["key"];

/** The stop a path is on: the stop's own path or one nested under it. Null for any other path. */
export function sidebarStopForPath(path: string): SidebarStopKey | null {
  const stop = SIDEBAR_STOPS.find((s) => path === s.path || path.startsWith(`${s.path}/`));
  return stop?.key ?? null;
}

/** A stop's row on the line, counted from 0 at the top. */
export function rowOf(stop: SidebarStopKey): number {
  return SIDEBAR_STOPS.findIndex((s) => s.key === stop);
}

/** A stop the user clicked, and the path they clicked it on. */
export interface SidebarPick {
  stop: SidebarStopKey;
  from: string;
}

/**
 * The pick still standing on `path`. A click holds only until the path
 * changes; after that the pick is gone for good, so a later return to the
 * same path (Back) goes by the path again.
 */
export function pickOnPath(pick: SidebarPick | null, path: string): SidebarPick | null {
  return pick && pick.from === path ? pick : null;
}

/** The active stop: a standing click's stop, otherwise the stop the path is on. */
export function activeSidebarStop(path: string, pick: SidebarPick | null): SidebarStopKey | null {
  return pickOnPath(pick, path)?.stop ?? sidebarStopForPath(path);
}

/** How a fill or icon color fades out or in, in ms. */
const FADE = 160;
/** The capsule's easing along the line. */
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

/** One change of the active stop. Times are in ms. */
export interface Trip {
  /** How many rows apart the two stops are. */
  rows: number;
  /** Whether the capsule runs the line. */
  travels: boolean;
  /** A fill or icon color fading out or in. */
  fade: number;
  /** The capsule's run along the line. */
  travel: number;
  /** When the new stop's fill starts fading in, from the start of the trip. */
  arrive: number;
  ease: string;
}


/**
 * The trip for a change of the active stop from `from` to `to`, where null is
 * no stop (also the state before first paint). The capsule travels only
 * between two different stops with reduced motion off; otherwise the fills
 * just fade, or switch at once with reduced motion.
 */
export function tripBetween(from: SidebarStopKey | null, to: SidebarStopKey | null, reducedMotion: boolean): Trip {
  const rows = from && to ? Math.abs(rowOf(to) - rowOf(from)) : 0;
  const fade = reducedMotion ? 0 : FADE;
  if (reducedMotion || rows === 0) return { rows, travels: false, fade, travel: 0, arrive: 0, ease: EASE };
  // From the prototype (variant D).
  const travel = 220 + 200 * rows;
  return { rows, travels: true, fade, travel, arrive: travel - 120, ease: EASE };
}
