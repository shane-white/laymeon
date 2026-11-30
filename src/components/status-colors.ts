/**
 * Status colors from DESIGN.md. Each tone pairs the parchment (light theme) ink
 * color with the navy (dark theme) color, so callers don't repeat the pair.
 * Pair every tone with a word or shape; color is never the only signal.
 */

/** Badge fill and text for a rating or check result. */
export const TONE = {
  /** Strong, Found, Good, Feels good. */
  good: "bg-sage/10 text-sage-ink dark:text-sage",
  /** Perfect match: the good color with a stronger, solid fill. */
  goodStrong: "bg-sage text-ink",
  /** Partial, Similar wording, Could improve, Practice more. */
  partial: "bg-amber/10 text-rust-ink dark:text-amber",
  info: "bg-cyan/10 text-cyan-ink dark:text-cyan",
  /** Something that isn't there (Missing, Not found, Weak match): neutral, not alarming. */
  absent: "bg-mist/10 text-ink-2 dark:text-mist",
  /** A problem the user should act on (Fix this, a failed check). */
  problem: "bg-rust/10 text-rust-ink dark:text-error-on-sky",
} as const;

/** The same tones as text only, for icons and inline labels. */
export const TONE_TEXT = {
  good: "text-sage-ink dark:text-sage",
  partial: "text-rust-ink dark:text-amber",
  problem: "text-rust-ink dark:text-error-on-sky",
} as const;

/** A faint amber fill for highlights and warnings. The text keeps the foreground color. */
export const HIGHLIGHT = "bg-amber/15";
