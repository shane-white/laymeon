"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { ProjectFields } from "@/components/documents/project-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { invalidateProfile } from "@/hooks/use-profile";

interface ExampleWorkPromptProps<T> {
  /** Prefixes the form's element IDs; unique on the page. */
  idPrefix: string;
  /** What the user is asked to describe, above the fields. */
  intro: ReactNode;
  /** More fields, between the intro and the project's title and description. */
  fields?: ReactNode;
  /** Where the Example Work is POSTed, as `{ ...body, title, description }`. */
  url: string;
  body?: Record<string, unknown>;
  submitLabel: string;
  /** The submit button's text while saving. */
  busyLabel: string;
  /** A failure of this kind means the Example Work was saved anyway: the prompt then shows only its message. */
  savedAnywayKind?: string;
  /** Shows a Cancel button that calls this. */
  onCancel?: () => void;
  /** Called with the response once saved. */
  onDone: (data: T) => void;
}

/**
 * Asks the user to describe a project. Saving adds it as an Example Work
 * (which rebuilds the Career Story in the background) through the feature's
 * endpoint, which does the rest: a Tailoring gap's Suggestion, or a Letter
 * Plan's pending Highlight.
 */
export function ExampleWorkPrompt<T>({
  idPrefix,
  intro,
  fields,
  url,
  body,
  submitLabel,
  busyLabel,
  savedAnywayKind,
  onCancel,
  onDone,
}: ExampleWorkPromptProps<T>) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The Example Work was saved but the rest failed: saving again would add it twice.
  const [savedAnyway, setSavedAnyway] = useState(false);

  async function handleSubmit() {
    if (!title.trim() || !description.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, title, description }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const { error: message, kind } = data as { error?: string; kind?: string };
        setError(message || "Couldn't save your project. Please try again.");
        if (savedAnywayKind && kind === savedAnywayKind) {
          setSavedAnyway(true);
          void refetchDocumentsAndCareerStory();
        }
        return;
      }
      void refetchDocumentsAndCareerStory();
      onDone(data as T);
    } catch {
      setError("Couldn't save your project. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function refetchDocumentsAndCareerStory() {
    return Promise.all([queryClient.invalidateQueries({ queryKey: ["documents"] }), invalidateProfile(queryClient)]);
  }

  if (savedAnyway) {
    return (
      <Alert>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <form
      className="space-y-4"
      aria-labelledby={`${idPrefix}-prompt`}
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <p id={`${idPrefix}-prompt`} className="text-sm">
        {intro}
      </p>
      {fields}
      <ProjectFields
        idPrefix={idPrefix}
        title={title}
        description={description}
        onTitleChange={setTitle}
        onDescriptionChange={setDescription}
        disabled={busy}
      />
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        It&rsquo;s saved to your Example Works, so your Career Story can use it for other Jobs too.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !title.trim() || !description.trim()}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {busy ? busyLabel : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
