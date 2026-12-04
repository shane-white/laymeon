"use client";

import Link from "next/link";
import { AlertTriangle, Check, Loader2, RefreshCw } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { changeNotes, type HighlightRow } from "./view";

function RequirementLine({ row }: { row: HighlightRow }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span>
        Proves: <span className="font-semibold">{row.requirement.text}</span>
      </span>
      <StatusBadge label={row.requirement.importance === "must_have" ? "Must-have" : "Nice-to-have"} className="bg-muted" />
    </span>
  );
}

/** One Career Story item to pick (or unpick) as a Highlight, with the Requirement it proves and any marks. */
function HighlightChoice({ row, onToggle, busy }: { row: HighlightRow; onToggle: (row: HighlightRow) => void; busy: boolean }) {
  const on = row.highlightId !== null;
  const changed = row.changes.length > 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={!row.canChoose || busy}
      onClick={() => onToggle(row)}
      className={cn(
        "flex w-full gap-3 rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed",
        on ? "border-foreground bg-sage/15" : "hover:bg-muted/60",
        !row.canChoose && "opacity-50",
        changed && "border-dashed border-amber",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
          on && "border-foreground bg-foreground text-background",
        )}
        aria-hidden
      >
        {on && <Check className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-semibold", row.changes.includes("item_gone") && "line-through")}>{row.label}</span>
        {row.reason && <span className="mt-0.5 block text-sm text-muted-foreground">{row.reason}</span>}
        <RequirementLine row={row} />
        {changeNotes(row.changes).map((note) => (
          <span key={note} className="mt-1 flex items-center gap-1 text-xs font-semibold text-rust-ink dark:text-amber">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
            {note}
          </span>
        ))}
      </span>
    </button>
  );
}

/**
 * The Highlights step: the ranked candidates (and any chosen Highlight that
 * isn't one) to pick two or three from. `addSomethingNew` is where "Add
 * something new" goes.
 */
export function HighlightsStep({
  rows,
  writing,
  written,
  failed,
  onWriteAgain,
  onToggle,
  busy,
  addSomethingNew,
}: {
  rows: HighlightRow[];
  /** The candidates are being written. */
  writing: boolean;
  /** The plan has candidates (possibly none). */
  written: boolean;
  failed: boolean;
  onWriteAgain: () => void;
  onToggle: (row: HighlightRow) => void;
  /** A change to the Highlights is being saved. */
  busy: boolean;
  addSomethingNew?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {writing && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" /> Matching your Career Story to what this Job asks for…
        </p>
      )}
      {!writing && failed && rows.length === 0 && (
        <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>We couldn&rsquo;t suggest Highlights just now.</p>
          <Button variant="outline" size="sm" onClick={onWriteAgain}>
            <RefreshCw /> Try again
          </Button>
        </div>
      )}
      {!writing && written && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nothing in your Career Story proves what this Job asks for yet. Add your experience on the{" "}
          <Link href="/profile" className="underline underline-offset-2">
            Career Story
          </Link>{" "}
          screen, or add something new.
        </p>
      )}
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id}>
              <HighlightChoice row={row} onToggle={onToggle} busy={busy} />
            </li>
          ))}
        </ul>
      )}
      {addSomethingNew}
      {written && !writing && rows.length > 0 && (
        <Button variant="ghost" size="sm" className="self-start text-muted-foreground" onClick={onWriteAgain}>
          <RefreshCw /> Suggest again
        </Button>
      )}
    </div>
  );
}
