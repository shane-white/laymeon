"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpdateJob, type UserJob } from "@/hooks/use-jobs";
import type { Document } from "@/hooks/use-documents";
import { toast } from "sonner";

// Radix Select doesn't allow an empty value, so "use the default" gets a sentinel.
const DEFAULT_VALUE = "__default__";

interface JobDocumentSelectProps {
  job: UserJob;
  /** The user's live uploaded documents of all types. */
  documents: Document[];
}

/** Picks the Resume a Job uses. A Job never uses a Cover letter. */
export function JobDocumentSelect({ job, documents }: JobDocumentSelectProps) {
  const updateJob = useUpdateJob();

  const options = documents.filter((d) => d.document_type === "resume");
  const defaultDoc = options.find((d) => d.is_default) ?? null;
  const selectedId = job.resume_document_id;
  // A selection that no longer exists (deleted) falls back to the default.
  const value =
    selectedId && options.some((d) => d.id === selectedId)
      ? selectedId
      : DEFAULT_VALUE;

  if (options.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        Resume: <span className="italic">none uploaded</span>
      </span>
    );
  }

  function handleChange(next: string) {
    updateJob.mutate(
      { id: job.id, resume_document_id: next === DEFAULT_VALUE ? null : next },
      { onError: (err) => toast.error(err.message) },
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5 text-xs">
      <span className="shrink-0 text-muted-foreground">Resume:</span>
      <Select value={value} onValueChange={handleChange} disabled={updateJob.isPending}>
        <SelectTrigger size="sm" className="h-7 max-w-56 min-w-0 px-2 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={DEFAULT_VALUE}>
            Default ({defaultDoc?.display_name ?? "none"})
          </SelectItem>
          <SelectSeparator />
          {options.map((doc) => (
            <SelectItem key={doc.id} value={doc.id}>
              <span className="truncate">
                {doc.display_name}
                {doc.target_role && (
                  <span className="text-muted-foreground"> · {doc.target_role}</span>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
