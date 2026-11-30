import { HIGHLIGHT } from "@/components/status-colors";
import { findMatch, type FoldedText } from "@/lib/jobs/search";
import { cn } from "@/lib/utils";

interface HighlightedTextProps {
  text: string;
  /** `text` folded for search; pass it to avoid refolding on each render. */
  folded: FoldedText;
  foldedQuery: string;
}

/** Shows `text` with the first match of the search query highlighted. */
export function HighlightedText({
  text,
  folded,
  foldedQuery,
}: HighlightedTextProps) {
  const range = findMatch(folded, foldedQuery);
  if (!range) return <>{text}</>;
  const [start, end] = range;
  return (
    <>
      {text.slice(0, start)}
      <mark className={cn("rounded-sm text-inherit", HIGHLIGHT)}>
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
