"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Copy, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TONE_TEXT, WARNING_PANEL } from "@/components/status-colors";
import type { EditDraftRequest } from "@/lib/letter-plan/draft";
import type { DraftSettings } from "@/lib/letter-plan/draft-key";
import type { Draft, LetterPlan } from "@/lib/letter-plan/letter-plan";
import { cn } from "@/lib/utils";
import { DraftError, useEditDraft, usePendingDraftWrite, useWriteDraft } from "./use-draft";
import { draftSettingsFor, draftState, LENGTHS, rewriteReplacesEdits, TONES, wordCount } from "./draft-view";

/**
 * The Draft's text as the user edits it, saved a moment after they stop
 * typing and on leaving the step. Saves go one at a time, in order, each for
 * the Draft that was shown when it was typed. A newly written Draft replaces
 * the text.
 */
function useDraftText(jobId: string, draft: Draft | null) {
  const edit = useEditDraft(jobId);
  const [text, setText] = useState(draft?.text ?? "");
  const [writtenAt, setWrittenAt] = useState(draft?.writtenAt ?? null);
  if ((draft?.writtenAt ?? null) !== writtenAt) {
    setWrittenAt(draft?.writtenAt ?? null);
    setText(draft?.text ?? "");
  }

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const waiting = useRef<EditDraftRequest | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const { mutateAsync } = edit;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = waiting.current;
    waiting.current = null;
    if (next === null) return;
    saving.current = saving.current.then(() =>
      mutateAsync(next).catch((err: unknown) => {
        // The Draft was written again meanwhile: the plan reloads with the new one.
        if (err instanceof DraftError && err.kind === "conflict") return;
        toast.error(err instanceof Error ? err.message : "Couldn't save your Draft.");
      }),
    );
  }, [mutateAsync]);

  const change = useCallback(
    (next: string) => {
      setText(next);
      if (!writtenAt) return;
      waiting.current = { text: next, writtenAt };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 800);
    },
    [flush, writtenAt],
  );

  /** Drops edits not saved yet, and resolves once those already sent are saved. */
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    waiting.current = null;
    return saving.current;
  }, []);

  useEffect(() => flush, [flush]);
  return { text, change, flush, discard };
}

function Choices<T extends string>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; note?: string }[];
  value: T;
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="mr-1 text-muted-foreground">{label}</span>
      {options.map((option) => (
        <Button
          key={option.value}
          size="xs"
          variant="outline"
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.note && <span className="opacity-70">{option.note}</span>}
        </Button>
      ))}
    </div>
  );
}

/**
 * The Draft step's writing part: Tone and Length, Write a Draft, then the
 * Draft to edit in place and copy, with Rewrite Draft once the plan, Tone or
 * Length changed since it was written. The plan summary above it is the tab's.
 */
export function DraftStep({ jobId, plan }: { jobId: string; plan: LetterPlan | null }) {
  const write = useWriteDraft(jobId);
  const pending = usePendingDraftWrite(jobId);
  const writing = pending !== null;
  const [settings, setSettings] = useState<DraftSettings>(() => draftSettingsFor(plan, pending));
  const { canWrite, planChanged } = draftState(plan, settings);
  const draft = plan?.draft ?? null;
  const text = useDraftText(jobId, draft);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function writeDraft(replaceEdits: boolean) {
    setConfirming(false);
    setFailed(null);
    // An edit not sent yet would land on the new Draft's text: drop it.
    await text.discard();
    write.mutate(
      { ...settings, replaceEdits },
      {
        onError: (err) => {
          if (err instanceof DraftError && err.kind === "draft_edited") setConfirming(true);
          else setFailed(err.message);
        },
      },
    );
  }

  function rewrite() {
    if (draft && rewriteReplacesEdits(draft, text.text)) setConfirming(true);
    else void writeDraft(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text.text);
      toast.success("Draft copied.");
    } catch {
      toast.error("Couldn't copy to the clipboard.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Choices label="Tone" options={TONES} value={settings.tone} disabled={writing} onChange={(tone) => setSettings((s) => ({ ...s, tone }))} />
        <Choices
          label="Length"
          options={LENGTHS.map((l) => ({ ...l, note: `~${l.words}` }))}
          value={settings.length}
          disabled={writing}
          onChange={(length) => setSettings((s) => ({ ...s, length }))}
        />
      </div>

      {!draft ? (
        <div className="flex flex-col items-start gap-2">
          <Button variant="ticket" disabled={!canWrite || writing} onClick={() => void writeDraft(false)}>
            {writing ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {writing ? "Writing your Draft…" : "Write a Draft"}
          </Button>
          {!canWrite && <p className="text-xs text-muted-foreground">Choose the three parts of your plan first.</p>}
        </div>
      ) : (
        <>
          {(planChanged || writing || confirming) && (
            <div className={cn("flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm", WARNING_PANEL)} role="status">
              {writing ? (
                <span className="flex flex-1 items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Rewriting your Draft…
                </span>
              ) : confirming ? (
                <>
                  <span className="flex-1 font-medium">This replaces your edits.</span>
                  <Button size="xs" variant="outline" onClick={() => void writeDraft(true)}>
                    Rewrite anyway
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setConfirming(false)}>
                    Keep my edits
                  </Button>
                </>
              ) : (
                <>
                  <AlertTriangle className={cn("h-4 w-4", TONE_TEXT.partial)} aria-hidden />
                  <span className="flex-1">The plan changed since this Draft was written.</span>
                  <Button size="xs" variant="outline" disabled={!canWrite} onClick={rewrite}>
                    <RotateCcw /> Rewrite Draft
                  </Button>
                </>
              )}
            </div>
          )}
          <Textarea
            aria-label="Draft"
            className="min-h-80 text-[15px] leading-relaxed"
            value={text.text}
            onChange={(e) => text.change(e.target.value)}
            onBlur={text.flush}
            disabled={writing}
          />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{wordCount(text.text)} words</span>
            <span className="flex-1" />
            <Button size="sm" variant="outline" disabled={writing || !text.text.trim()} onClick={() => void copy()}>
              <Copy /> Copy
            </Button>
          </div>
        </>
      )}
      {failed && !writing && <p className="text-sm text-destructive">{failed}</p>}
    </div>
  );
}
