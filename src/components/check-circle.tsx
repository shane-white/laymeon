import { cn } from "@/lib/utils";

const SIZES = {
  /** A Stop's marker, or a small header sign. */
  sm: { circle: "size-5", check: "size-3" },
  /** A screen's lead mark. */
  md: { circle: "size-10", check: "size-5" },
  /** The arrival panel's lead mark: grows on wider screens. */
  lg: { circle: "size-10 sm:size-12", check: "size-5 sm:size-6" },
} as const;

interface CheckCircleProps {
  size: keyof typeof SIZES;
  /** Draws the check in once, as the arrival panel does. */
  draw?: boolean;
  className?: string;
}

/** The sage circle with an ink check that marks something finished. Decorative: say it in words too. */
export function CheckCircle({ size, draw = false, className }: CheckCircleProps) {
  const s = SIZES[size];
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-sage text-ink", s.circle, className)}
    >
      <svg
        viewBox="0 0 24 24"
        className={s.check}
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className={cn(draw && "animate-arrival-check")} />
      </svg>
    </span>
  );
}
