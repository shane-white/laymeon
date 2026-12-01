/**
 * Status colors from DESIGN.md. Each tone pairs the parchment (light theme) ink
 * color with the navy (dark theme) color, so callers don't repeat the pair.
 * Pair every tone with a symbol and a word: the symbol (aria-hidden) sits
 * before the word, which carries the meaning. Color is never the only signal.
 *
 * These are rating and check tones. Job statuses have their own mapping in
 * src/lib/jobs/statuses.ts.
 */

/** Text color per tone, for icons and inline labels. */
export const TONE_TEXT = {
  /**
   * Strong, Found, Good, Ready to send; the check mark for a screener the
   * resume shows or a resume with nothing to fix.
   */
  good: "text-sage-ink dark:text-sage",
  /**
   * Partial, Similar wording, Could improve, A few fixes; also the warning icon
   * on something out of date (a stale report, Earlier-version hints) and the
   * "not on your resume" note.
   */
  partial: "text-rust-ink dark:text-amber",
  /** Information. */
  info: "text-cyan-ink dark:text-cyan",
  /** Something that isn't there (Missing, Not found, Weak match): neutral, not alarming. */
  absent: "text-ink-2 dark:text-mist",
  /** A problem the user should act on (Fix this, Needs work, a screener the resume doesn't show). */
  problem: "text-rust-ink dark:text-error-on-sky",
} as const;

export type Tone = keyof typeof TONE_TEXT;

/** Faint fill per tone, behind a badge or a block of text. */
export const TONE_FILL = {
  good: "bg-sage/10",
  partial: "bg-amber/10",
  info: "bg-cyan/10",
  absent: "bg-mist/10",
  problem: "bg-rust/10",
} as const satisfies Record<Tone, string>;

const tones = Object.keys(TONE_TEXT) as Tone[];

/** Badge fill and text for a rating or check result: the tone's fill plus its text color. */
export const TONE = {
  ...(Object.fromEntries(tones.map((t) => [t, `${TONE_FILL[t]} ${TONE_TEXT[t]}`])) as Record<Tone, string>),
  /** Perfect match: the good color as a solid fill. */
  goodStrong: "bg-sage text-ink",
};

/**
 * A faint amber fill for highlights: search matches, placeholders to fill in,
 * the quoted resume text. The text keeps the foreground color.
 */
export const HIGHLIGHT = "bg-amber/15";

/** A warning panel: faint amber fill and border. Text stays neutral; the icon takes TONE_TEXT.partial. */
export const WARNING_PANEL = "border-amber/40 bg-amber/10";
