"use client";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DocumentListItem } from "@/components/documents/document-list-item";
import { UploadDocumentDialog } from "@/components/documents/upload-document-dialog";
import { AddProjectDialog } from "@/components/documents/add-project-dialog";
import { useDocuments, type Document } from "@/hooks/use-documents";
import { useResumeReviews } from "@/hooks/use-resume-reviews";
import { OVERALL_LABELS } from "@/components/resume-review/labels";
import { TONE_TEXT } from "@/components/status-colors";
import type { DocumentType } from "@/lib/documents/document";
import { cn } from "@/lib/utils";
import { BRAND_NAME } from "@/lib/brand";
import { AlertTriangle, ClipboardCheck, FileText, Lightbulb, Plus, Upload } from "lucide-react";

interface DocumentSidebarProps {
  selectedDocId: string | null;
  onSelectDoc: (id: string) => void;
  /** The resume whose review report is open. */
  selectedReportId: string | null;
  onSelectReport: (resumeDocumentId: string) => void;
}

/** Keyboard-and-mouse row for the Generated Documents list. */
function GeneratedRow({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-current={selected || undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
        selected ? "bg-accent text-accent-foreground" : "hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {children}
    </div>
  );
}

const SECTIONS: readonly {
  type: DocumentType;
  title: string;
  label: string;
  /** A line under the heading. */
  description?: string;
}[] = [
  { type: "resume", title: "Resumes", label: "Resume" },
  {
    type: "cover_letter",
    title: "Cover Letters",
    label: "Cover Letter",
    description: `${BRAND_NAME} reads your cover letters to build your Career Story.`,
  },
  { type: "project", title: "Example Works", label: "Project" },
];

/** The dialog that adds a document of `type`, opened by `children`. */
function AddDocumentDialog({
  type,
  children,
}: {
  type: (typeof SECTIONS)[number]["type"];
  children: React.ReactNode;
}) {
  return type === "project" ? (
    <AddProjectDialog>{children}</AddProjectDialog>
  ) : (
    <UploadDocumentDialog documentType={type}>{children}</UploadDocumentDialog>
  );
}

/** The Default Resume first, then newest first (the API already returns newest first). */
function sortDocuments(docs: Document[]): Document[] {
  return [...docs].sort((a, b) => Number(b.is_default) - Number(a.is_default));
}

export function DocumentSidebar({
  selectedDocId,
  onSelectDoc,
  selectedReportId,
  onSelectReport,
}: DocumentSidebarProps) {
  const { data: documents, isLoading } = useDocuments();
  const { data: reviews } = useResumeReviews();

  // Projects can be written in the app as well as uploaded.
  const uploaded = documents?.filter((d) => d.source !== "generated") ?? [];
  const generated = documents?.filter((d) => d.source === "generated") ?? [];

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full min-w-0 flex-col border-r">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <FileText className="h-4 w-4" />
          <h2 className="text-sm font-semibold">Documents</h2>
        </div>
        {/* Radix wraps content in a display:table div that grows to fit the
            longest name; make it a block so rows truncate at the panel width. */}
        <ScrollArea className="h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:block!">
          <div className="p-3">
            {SECTIONS.map(({ type, title, label, description }) => {
              const verb = type === "project" ? "Add" : "Upload";
              const docs = sortDocuments(
                uploaded.filter((d) => d.document_type === type),
              );
              return (
                <section key={type} className="mb-4">
                  <div className="mb-1 flex items-center justify-between px-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      {title}
                    </p>
                    {docs.length > 0 && (
                      <AddDocumentDialog type={type}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label={`${verb} ${label}`}
                          title={`${verb} ${label}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </AddDocumentDialog>
                    )}
                  </div>
                  {description && (
                    <p className="mb-1.5 px-1 text-xs text-muted-foreground">{description}</p>
                  )}
                  {isLoading ? (
                    <Skeleton className="h-9 w-full" />
                  ) : docs.length === 0 ? (
                    <AddDocumentDialog type={type}>
                      <button className="flex w-full items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                        {type === "project" ? (
                          <Lightbulb className="h-4 w-4 shrink-0" />
                        ) : (
                          <Upload className="h-4 w-4 shrink-0" />
                        )}
                        <span>
                          {verb} {label}
                        </span>
                      </button>
                    </AddDocumentDialog>
                  ) : (
                    <div className="space-y-1">
                      {docs.map((doc) => (
                        <DocumentListItem
                          key={doc.id}
                          document={doc}
                          isSelected={doc.id === selectedDocId}
                          onSelect={onSelectDoc}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}

            <Separator className="my-3" />

            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
              Generated Documents
            </p>
            {generated.length === 0 && !reviews?.length ? (
              <p className="px-1 text-xs text-muted-foreground">
                No generated documents yet
              </p>
            ) : (
              <div className="space-y-1">
                {reviews?.map((review) => {
                  const stale = review.resumeDeleted || review.outOfDate;
                  const status = review.resumeDeleted
                    ? "The resume was deleted"
                    : review.outOfDate
                      ? "Made from an earlier version of the resume"
                      : review.overallLabel
                        ? OVERALL_LABELS[review.overallLabel].label
                        : undefined;
                  return (
                    <GeneratedRow
                      key={review.id}
                      selected={review.resumeDocumentId === selectedReportId}
                      onSelect={() => onSelectReport(review.resumeDocumentId)}
                    >
                      <ClipboardCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1 truncate" title={status}>
                        Report: {review.resumeName}
                      </span>
                      {stale && (
                        <AlertTriangle
                          className={cn("h-3.5 w-3.5 shrink-0", TONE_TEXT.partial)}
                          aria-label={status}
                        />
                      )}
                    </GeneratedRow>
                  );
                })}
                {generated.map((doc) => (
                  <GeneratedRow
                    key={doc.id}
                    selected={doc.id === selectedDocId}
                    onSelect={() => onSelectDoc(doc.id)}
                  >
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">
                      {doc.display_name}
                    </span>
                  </GeneratedRow>
                ))}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>
    </TooltipProvider>
  );
}
