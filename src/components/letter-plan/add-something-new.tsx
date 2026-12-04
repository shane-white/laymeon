"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Info, Loader2, Plus } from "lucide-react";
import { ExampleWorkPrompt } from "@/components/tailoring/example-work-prompt";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProfile } from "@/hooks/use-profile";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import type { HighlightRequirement, LetterPlan, LetterPlanChange, PendingHighlight } from "@/lib/letter-plan/letter-plan";
import { letterPlanKey } from "./use-letter-plan";
import { defaultRequirement, pendingOutcomeNote, requirementOptions } from "./view";

/**
 * An Example Work added from the plan: waiting for the Rebuild to make it a
 * Highlight, or, once the Rebuild read it, why it didn't become one.
 */
function PendingTile({
  pending,
  failed,
  onRemove,
}: {
  pending: PendingHighlight;
  /** The Rebuild failed, so it won't become a Highlight unless the Career Story is rebuilt. */
  failed: boolean;
  onRemove: () => void;
}) {
  const { outcome } = pending;
  const waiting = !outcome && !failed;
  return (
    <li className="flex gap-3 rounded-md border border-dashed p-3 text-sm" aria-busy={waiting}>
      {outcome ? (
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : failed ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rust-ink dark:text-amber" aria-hidden />
      ) : (
        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{pending.title}</span>
        <span className="mt-0.5 block text-muted-foreground">
          {outcome
            ? pendingOutcomeNote(outcome)
            : failed
              ? "Your Career Story couldn't be updated with it. Rebuild it on the Career Story screen, or remove this."
              : "Adding it to your Career Story. It becomes a Highlight when that's done."}
        </span>
        <span className="mt-1 block text-xs">
          Proves: <span className="font-semibold">{pending.requirement.text}</span>
        </span>
      </span>
      {!waiting && (
        <Button variant="ghost" size="sm" className="self-start" onClick={onRemove}>
          {outcome ? "Dismiss" : "Remove"}
        </Button>
      )}
    </li>
  );
}

/**
 * "Add something new", under the Highlight candidates: the Example Works
 * added from the plan that are still waiting to become Highlights, and a
 * prompt to add another, for one of the Job's Requirements.
 */
export function AddSomethingNew({
  jobId,
  plan,
  requirements,
  onChange,
}: {
  jobId: string;
  plan: LetterPlan | null;
  /** The Job's Match Report Requirements. */
  requirements: HighlightRequirement[];
  onChange: (change: LetterPlanChange) => void;
}) {
  const queryClient = useQueryClient();
  const { data: careerStory } = useProfile();
  const rebuildFailed = !!careerStory && !careerStory.rebuild.running && !!careerStory.rebuild.error;
  const [open, setOpen] = useState(false);
  const [requirement, setRequirement] = useState<string | null>(null);
  const options = requirementOptions(requirements);
  const chosen = requirement ?? defaultRequirement(requirements, plan);
  const pending = plan?.pendingHighlights ?? [];

  return (
    <div className="flex flex-col gap-2">
      {pending.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Added to your Career Story">
          {pending.map((p) => (
            <PendingTile
              key={p.documentId}
              pending={p}
              failed={rebuildFailed}
              onRemove={() => onChange({ kind: "remove_pending_highlight", documentId: p.documentId })}
            />
          ))}
        </ul>
      )}
      {open && chosen ? (
        <div className="rounded-md border p-4">
          <ExampleWorkPrompt<LetterPlanResponse>
            idPrefix="something-new"
            intro="Done something your Career Story doesn't show yet? Describe a project that shows it, and it becomes a Highlight."
            fields={
              <div className="space-y-2">
                <Label htmlFor="something-new-requirement">What it proves</Label>
                <Select value={chosen} onValueChange={setRequirement}>
                  <SelectTrigger id="something-new-requirement" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((r) => (
                      <SelectItem key={r.text} value={r.text}>
                        {r.text}
                        {r.importance === "must_have" ? "" : " (nice-to-have)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            url={`/api/jobs/${jobId}/letter-plan/something-new`}
            body={{ requirement: chosen }}
            submitLabel="Save and add as a Highlight"
            busyLabel="Saving…"
            onCancel={() => setOpen(false)}
            onDone={(data) => {
              queryClient.setQueryData(letterPlanKey(jobId), data);
              // Adding it can make the plan, which the Jobs list says the Job has.
              if (!plan) void queryClient.invalidateQueries({ queryKey: ["jobs"] });
              setOpen(false);
              setRequirement(null);
            }}
          />
        </div>
      ) : (
        options.length > 0 && (
          <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
            <Plus /> Add something new
          </Button>
        )
      )}
    </div>
  );
}
