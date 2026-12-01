import { cn } from "@/lib/utils";

/** How full the dot is: the fuller, the better the fit. */
export type RatingFill = "perfect" | "full" | "half" | "empty";

const FILL: Record<RatingFill, string> = {
  // Filled, with an outer ring that doesn't take layout space.
  perfect: "bg-current outline-[1.5px] outline-current outline-offset-[1.5px] outline-solid",
  full: "bg-current",
  half: "bg-[linear-gradient(to_right,currentColor_50%,transparent_50%)]",
  empty: "",
};

/**
 * The rating shape from DESIGN.md: a 12px circle with a 2.5px rim in the
 * label's color (currentColor), filled by how good the fit is. It sits before
 * the rating's word, which carries the meaning, so it's hidden from screen readers.
 */
export function RatingDot({ fill, className }: { fill: RatingFill; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-3 shrink-0 rounded-full border-[2.5px] border-current",
        FILL[fill],
        className,
      )}
    />
  );
}
