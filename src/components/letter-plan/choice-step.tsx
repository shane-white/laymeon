"use client";

import { useState, type ReactNode } from "react";
import { Check, Loader2, PenLine, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface ChoiceOption {
  text: string;
  /** A line under it, e.g. where it came from. */
  note?: string;
}

/**
 * One short part of the Letter Plan (Why this company or the Angle): the
 * suggestions to pick from, then editing the chosen one or writing your own.
 */
export function ChoiceStep({
  label,
  options,
  value,
  maxLength,
  onChange,
  onBlur,
  suggesting,
  failed,
  onSuggestAgain,
  empty,
}: {
  /** Names the text box, e.g. "Why this company". */
  label: string;
  /** Null until suggestions are written. */
  options: ChoiceOption[] | null;
  value: string;
  maxLength: number;
  onChange: (text: string, now?: boolean) => void;
  onBlur: () => void;
  suggesting: boolean;
  /** Suggesting failed: the user can try again or write their own. */
  failed: boolean;
  onSuggestAgain: () => void;
  /** Shown instead of the suggestions when there's nothing to suggest from yet. */
  empty?: ReactNode;
}) {
  const picked = options?.find((o) => o.text === value) ?? null;
  const [editing, setEditing] = useState(value.trim() !== "" && !picked);

  return (
    <div className="flex flex-col gap-3">
      {empty ?? (
        <>
          {suggesting && !options?.length && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> Writing suggestions…
            </p>
          )}
          {options && options.length > 0 && (
            <ul className="flex flex-col gap-2">
              {options.map((option) => {
                const on = option === picked;
                return (
                  <li key={option.text}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setEditing(false);
                        onChange(option.text, true);
                      }}
                      className={cn(
                        "flex w-full gap-3 rounded-md border p-3 text-left text-sm transition-colors",
                        on ? "border-foreground bg-sage/15" : "hover:bg-muted/60",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                          on && "border-foreground bg-foreground text-background",
                        )}
                        aria-hidden
                      >
                        {on && <Check className="h-3 w-3" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        {option.text}
                        {option.note && <span className="mt-1 block text-xs text-muted-foreground">{option.note}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {failed && !suggesting && !options?.length && (
            <p className="text-sm text-muted-foreground">We couldn&rsquo;t suggest any just now. Try again, or write your own.</p>
          )}
        </>
      )}

      {editing ? (
        <div className="flex flex-col gap-1">
          <Textarea
            aria-label={label}
            autoFocus
            value={value}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            placeholder="In your own words…"
            className="min-h-24"
          />
          <span className="self-end text-xs text-muted-foreground">
            {value.length}/{maxLength}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <PenLine /> {picked ? "Edit this one" : "Write my own"}
          </Button>
          {!empty && (options !== null || failed) && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={suggesting} onClick={onSuggestAgain}>
              {suggesting ? <Loader2 className="animate-spin" /> : <RefreshCw />} Suggest others
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
