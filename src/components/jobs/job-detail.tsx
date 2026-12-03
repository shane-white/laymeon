"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Banknote,
  BarChart3,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
} from "lucide-react";
import { formatLocation, formatSeniorityLevel } from "@/lib/jobs/details";
import { useAnalyzeJob, type UserJob } from "@/hooks/use-jobs";
import { getInitialTabs, parseStoredTabs, type TabKey } from "@/lib/job-tabs";
import { useDocuments } from "@/hooks/use-documents";
import { useJobTabRequest } from "@/hooks/use-job-tab-request";
import { statusColors, statusIcon, statusLabel } from "@/lib/jobs/statuses";
import { JobDescriptionTab } from "@/components/jobs/job-description-tab";
import { AnalysisTab } from "@/components/jobs/analysis-tab";
import { NotesTab } from "@/components/jobs/notes-tab";
import { JobDocumentSelect } from "@/components/jobs/job-document-select";
import { TailoringTab } from "@/components/tailoring/tailoring-tab";
import { InterviewPrepTab } from "@/components/interview-prep/interview-prep-tab";
import { toast } from "sonner";

interface JobDetailProps {
  job: UserJob | null;
}

const TAB_OPTIONS = [
  { key: "match_analysis" as const, label: "Resume Match Analysis", analyzeLabel: "Analyze", reanalyzeLabel: "Re-analyze", description: "Click 'Analyze' to see how well your resume matches this job: must-have requirements, search words recruiters use, and what to fix first. Requires an uploaded resume." },
  { key: "resume_suggestions" as const, label: "Resume Suggestions" },
  { key: "cover_letter_suggestions" as const, label: "Cover Letter Suggestions", analyzeLabel: "Get Suggestions", reanalyzeLabel: "Regenerate", description: "Click 'Get Suggestions' to get cover letter suggestions for this job. Requires an uploaded resume." },
  { key: "interview_prep" as const, label: "Interview Prep" },
  { key: "notes" as const, label: "Notes" },
] as const;

function getStoredTabs(jobId: string): TabKey[] | null {
  try {
    return parseStoredTabs(localStorage.getItem(`job-tabs-${jobId}`));
  } catch {
    return null;
  }
}

function storeJobTabs(jobId: string, tabs: TabKey[]) {
  try {
    localStorage.setItem(`job-tabs-${jobId}`, JSON.stringify(tabs));
  } catch {}
}

export function JobDetail({ job }: JobDetailProps) {
  if (!job) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
        <FileText className="h-10 w-10" />
        <p className="text-sm">Select a job to view details</p>
      </div>
    );
  }

  // Keyed on the job so tab state starts fresh for each job.
  return <JobDetailContent key={job.id} job={job} />;
}

/** The tab asked for from elsewhere for this Job, e.g. Interview Prep after starting Prepare from the jobs list. */
function requestedTab(jobId: string): TabKey | null {
  const { request } = useJobTabRequest.getState();
  return request?.jobId === jobId ? request.tab : null;
}

function JobDetailContent({ job }: { job: UserJob }) {
  const [initialRequest] = useState(() => requestedTab(job.id));
  const [openTabs, setOpenTabs] = useState<TabKey[]>(() => {
    const tabs = getInitialTabs(job, getStoredTabs(job.id));
    return initialRequest && !tabs.includes(initialRequest) ? [...tabs, initialRequest] : tabs;
  });
  const [activeTab, setActiveTab] = useState<TabKey>(initialRequest ?? "description");
  const analyzeJob = useAnalyzeJob();
  const { data: documents } = useDocuments();

  const uploadedDocuments =
    documents?.filter((d) => d.source === "uploaded") ?? [];
  const hasResume = uploadedDocuments.some((d) => d.document_type === "resume");

  const listing = job.job_listing;
  const StatusIcon = statusIcon(job.status);
  const displayTitle = job.custom_job_title || listing.extracted_job_title;
  const displayCompany =
    job.custom_job_company || listing.extracted_company_name;
  const location = formatLocation(listing);
  const level = formatSeniorityLevel(listing.seniority_level);
  const details = [
    location && { icon: MapPin, label: "Location", text: location },
    listing.salary && { icon: Banknote, label: "Salary", text: listing.salary },
    level && { icon: BarChart3, label: "Level", text: level },
  ].filter((d) => !!d);

  const availableTabs = TAB_OPTIONS.filter(
    (t) => !openTabs.includes(t.key),
  );

  function showTab(key: TabKey) {
    setOpenTabs((tabs) => {
      if (tabs.includes(key)) return tabs;
      const next = [...tabs, key];
      storeJobTabs(job.id, next);
      return next;
    });
    setActiveTab(key);
  }

  // Take a tab request made before this Job was shown, then listen for later ones.
  useEffect(() => {
    if (initialRequest) {
      useJobTabRequest.getState().clear();
      storeJobTabs(job.id, openTabs);
    }
    return useJobTabRequest.subscribe(() => {
      const tab = requestedTab(job.id);
      if (!tab) return;
      useJobTabRequest.getState().clear();
      showTab(tab);
    });
    // Runs once per Job: JobDetailContent is keyed on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex flex-col gap-1 border-b px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg" title={displayTitle}>
              {displayTitle}
            </h1>
            {displayCompany && (
              <p className="text-sm text-muted-foreground">
                {displayCompany}
              </p>
            )}
            {details.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {details.map(({ icon: Icon, label, text }) => (
                  <span key={label} className="inline-flex items-center gap-1">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-label={label} />
                    {text}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Badge
            variant="outline"
            className={`shrink-0 border-none ${statusColors[job.status] ?? ""}`}
          >
            {StatusIcon && <StatusIcon aria-hidden />}
            {statusLabel(job.status)}
          </Badge>
        </div>
        {listing.url && (
          <a
            href={listing.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="h-3 w-3" />
            View original listing
          </a>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <JobDocumentSelect job={job} type="resume" documents={uploadedDocuments} />
          <JobDocumentSelect job={job} type="cover_letter" documents={uploadedDocuments} />
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as TabKey)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex items-center border-b px-2">
          <TabsList variant="line" className="h-9">
            <TabsTrigger value="description">Description</TabsTrigger>
            {openTabs
              .filter((t) => t !== "description")
              .map((tabKey) => {
                const opt = TAB_OPTIONS.find((o) => o.key === tabKey);
                return (
                  <TabsTrigger key={tabKey} value={tabKey}>
                    {opt?.label ?? tabKey}
                  </TabsTrigger>
                );
              })}
          </TabsList>
          {availableTabs.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Add tab"
                  className="ml-1 h-7 w-7 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {availableTabs.map((t) => (
                  <DropdownMenuItem
                    key={t.key}
                    onClick={() => showTab(t.key)}
                  >
                    {t.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <TabsContent value="description" className="flex min-h-0 flex-1 flex-col">
          <JobDescriptionTab description={listing.description} />
        </TabsContent>

        <TabsContent value="resume_suggestions" className="flex min-h-0 flex-1 flex-col">
          <TailoringTab job={job} />
        </TabsContent>

        <TabsContent value="interview_prep" className="flex min-h-0 flex-1 flex-col">
          <InterviewPrepTab job={job} />
        </TabsContent>

        {(["match_analysis", "cover_letter_suggestions"] as const).map((type) => {
          const opt = TAB_OPTIONS.find((o) => o.key === type)!;
          return (
            <TabsContent key={type} value={type} className="flex min-h-0 flex-1 flex-col">
              <AnalysisTab
                content={job[type]}
                {...(type === "match_analysis" && {
                  report: job.match_report,
                  job,
                  legacyNotice:
                    "This is an older analysis. Re-analyze to get the new match report with a requirements checklist and search words.",
                })}
                onAnalyze={() =>
                  analyzeJob.mutate(
                    { id: job.id, type },
                    { onError: (err) => toast.error(err.message) },
                  )
                }
                isPending={
                  analyzeJob.isPending &&
                  analyzeJob.variables?.type === type
                }
                hasResume={hasResume}
                generatedWith={job.analysis_documents?.[type]?.resume_name}
                analyzeLabel={"analyzeLabel" in opt ? opt.analyzeLabel : ""}
                reanalyzeLabel={"reanalyzeLabel" in opt ? opt.reanalyzeLabel : ""}
                description={"description" in opt ? opt.description : ""}
              />
            </TabsContent>
          );
        })}

        <TabsContent value="notes" className="flex min-h-0 flex-1 flex-col">
          <NotesTab userJobId={job.id} content={job.notes} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
