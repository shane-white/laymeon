/**
 * The first sentence of a Match Report's text, such as its overall reason,
 * for the arrival panel. A sentence ends at ".", "!" or "?" followed by a
 * space and a capital letter, so "4.5 yrs" and "e.g. at" stay inside it.
 */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const end = /[.!?](?=\s+[A-Z])/.exec(trimmed);
  return end ? trimmed.slice(0, end.index + 1) : trimmed;
}
