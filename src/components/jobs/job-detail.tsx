"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Banknote, BarChart3, ExternalLink, FileText, MapPin } from "lucide-react";
import { formatLocation, formatSeniorityLevel } from "@/lib/jobs/details";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateJobStatus, type UserJob } from "@/hooks/use-jobs";
import {
  getInitialTabs,
  getOpeningTab,
  isClosable,
  parseClosedTabs,
  parseStoredTab,
  parseStoredTabs,
  withTabAdded,
  withTabClosed,
  type ExtraTabKey,
  type MatchRun,
  type NextStep,
  type TabKey,
} from "@/lib/job-tabs";
import { firstSentence } from "@/lib/match-report/sentence";
import type { MatchReportResponse } from "@/lib/match-report/http";
import type { MadeFrom } from "@/components/jobs/match-report-view";
import { MatchReportNotice } from "@/components/jobs/match-report-notice";
import {
  matchReportKey,
  useMarkMatchReportSeen,
  useMatchReport,
  useRunMatchReport,
} from "@/components/jobs/use-match-report";
import { useDocuments } from "@/hooks/use-documents";
import { useJobTabRequest } from "@/hooks/use-job-tab-request";
import { statusColors, statusIcon, statusLabel } from "@/lib/jobs/statuses";
import { JobDescriptionTab } from "@/components/jobs/job-description-tab";
import { MatchReportTab } from "@/components/jobs/match-report-tab";
import { NotesTab } from "@/components/jobs/notes-tab";
import { JobResumeSelect } from "@/components/jobs/job-resume-select";
import { RouteStrip } from "@/components/jobs/route-strip";
import { useJobRoute } from "@/components/jobs/use-job-route";
import { MatchArrival } from "@/components/jobs/match-arrival";
import { WhatsNext } from "@/components/jobs/whats-next";
import { useStartTailoring } from "@/components/tailoring/use-tailoring";
import { usePrepareSection } from "@/components/interview-prep/use-interview-prep";
import { TailoringTab } from "@/components/tailoring/tailoring-tab";
import { InterviewPrepTab, type PracticeRequest } from "@/components/interview-prep/interview-prep-tab";
import { CoverLetterTab } from "@/components/letter-plan/cover-letter-tab";
import { toast } from "sonner";

interface JobDetailProps {
  job: UserJob | null;
}

/** What the Resume Match tab says before the Match Report is made. */
const MATCH_DESCRIPTION =
  "Run a Match Report to see how well your Resume matches this Job: must-have Requirements, search words recruiters use, and what to fix first. Requires an uploaded Resume.";

/**
 * What this browser remembers about a Job's tabs, in localStorage: the open
 * tabs (`job-tabs-<id>`), the extra tabs closed here (`job-tabs-closed-<id>`)
 * and the tab last open (`job-tab-<id>`). When storage can't be used,
 * nothing is remembered.
 */
const tabStorage = {
  read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write(key: string, value: unknown) {
    try {
      localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    } catch {}
  },
};

const openTabsKey = (jobId: string) => `job-tabs-${jobId}`;
const closedTabsKey = (jobId: string) => `job-tabs-closed-${jobId}`;
const lastTabKey = (jobId: string) => `job-tab-${jobId}`;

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
  const [closedTabs, setClosedTabs] = useState<ExtraTabKey[]>(() => {
    const closed = parseClosedTabs(tabStorage.read(closedTabsKey(job.id)));
    return initialRequest ? withTabAdded(closed, initialRequest) : closed;
  });
  const [openTabs, setOpenTabs] = useState<TabKey[]>(() => {
    const tabs = getInitialTabs(job, parseStoredTabs(tabStorage.read(openTabsKey(job.id))), closedTabs);
    return initialRequest && !tabs.includes(initialRequest) ? [...tabs, initialRequest] : tabs;
  });
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const last = parseStoredTab(tabStorage.read(lastTabKey(job.id)));
    // The Match Report as last loaded in this page, else the Jobs list's rating of it.
    const loaded = queryClient.getQueryData<MatchReportResponse>(matchReportKey(job.id));
    return getOpeningTab({
      requested: initialRequest,
      // A tab closed on this device since doesn't open.
      last: last && openTabs.includes(last) ? last : null,
      hasMatchReport: loaded ? !!loaded.matchReport : !!job.match_rating,
    });
  });
  const matchReportQuery = useMatchReport(job);
  const matchReport = matchReportQuery.data;
  const runMatch = useRunMatchReport(job.id);
  const { data: documents } = useDocuments();

  // Failed stays on the Match Stop until the next attempt, or until another
  // Job is opened (this component is keyed on the Job).
  const matchRun: MatchRun = runMatch.isPending ? "running" : runMatch.isError ? "failed" : "idle";
  const uploadedDocuments =
    documents?.filter((d) => d.source === "uploaded") ?? [];
  const hasResume = uploadedDocuments.some((d) => d.document_type === "resume");
  const route = useJobRoute(job, matchReport, matchRun, { hasResume: documents ? hasResume : null, openTabs });

  const markSeen = useMarkMatchReportSeen(job.id);
  const updateStatus = useUpdateJobStatus();
  const startTailoring = useStartTailoring(job.id);
  const { prepareAll } = usePrepareSection(job.id);
  const { nextStep, highPoint } = route;
  const router = useRouter();
  // Practice asked for from the header, for the Interview Prep tab. Dropped when another tab opens.
  const [practiceRequest, setPracticeRequest] = useState<PracticeRequest | null>(null);

  // The report run whose arrival is playing in this view. It plays once per
  // run, the first time Match is open while the run's arrival is unseen, and
  // stays for this view after it's recorded as seen.
  const generatedAt = matchReport?.matchReport?.generatedAt ?? null;
  const [arrivalRun, setArrivalRun] = useState<string | null>(null);
  const arriving = arrivalRun !== null && arrivalRun === generatedAt;
  const { mutate: markSeenMutate } = markSeen;
  useEffect(() => {
    if (activeTab !== "match_analysis" || !route.playArrival || !generatedAt || arrivalRun === generatedAt) return;
    setArrivalRun(generatedAt);
    markSeenMutate(generatedAt);
  }, [activeTab, route.playArrival, generatedAt, arrivalRun, markSeenMutate]);

  /** Takes the Next step: each button does what it says. */
  function takeNextStep(step: NextStep) {
    switch (step.kind) {
      case "add_resume":
        router.push("/documents");
        return;
      case "run_match":
      case "match_failed":
      case "rerun_match":
        runMatchReport();
        selectTab("match_analysis");
        return;
      case "start_tailoring":
        startTailoring.mutate({ runMatchReport: false, startOver: false });
        selectTab("resume_suggestions");
        return;
      case "work_through_suggestions":
      case "update_tailoring":
        selectTab("resume_suggestions");
        return;
      case "mark_as_applied":
        updateStatus.mutate({ id: job.id, status: "applied" }, { onError: () => toast.error("Couldn't mark this Job as applied.") });
        return;
      case "prepare_for_interview":
        if (route.interviewPrep.state.kind === "not_started") prepareAll();
        selectTab("interview_prep");
        return;
      case "practice":
      case "open_practice":
        setPracticeRequest({ quickMix: step.kind === "practice", key: Date.now() });
        selectTab("interview_prep");
        return;
      // Under way: the button is disabled.
      case "match_running":
      case "preparing_suggestions":
      case "researching_interview_prep":
        return;
    }
  }

  // A new Perfect or Strong report made from the Job's Resume now heads the Match Stop once.
  const matchHeader =
    highPoint && arriving && matchReport?.matchReport ? (
      <MatchArrival label={highPoint} sentence={firstSentence(matchReport.matchReport.report.overall.reason)} />
    ) : null;

  // The Match Report always says what it was made from: the Job's Resume.
  const resumeName = matchReport?.resume?.name || "your Resume";
  const madeFrom: MadeFrom = { generatedAt: generatedAt ?? "", resumeName };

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

  function runMatchReport() {
    runMatch.mutate(undefined, { onError: (err) => toast.error(err.message) });
  }

  function selectTab(key: TabKey) {
    setActiveTab(key);
    // Leaving Match settles its arrival: it doesn't play again in this view.
    if (key !== "match_analysis") setArrivalRun(null);
    if (key !== "interview_prep") setPracticeRequest(null);
    tabStorage.write(lastTabKey(job.id), key);
  }

  function showTab(key: TabKey) {
    setOpenTabs((tabs) => {
      if (tabs.includes(key)) return tabs;
      const next = [...tabs, key];
      tabStorage.write(openTabsKey(job.id), next);
      return next;
    });
    setClosedTabs((closed) => {
      const next = withTabAdded(closed, key);
      tabStorage.write(closedTabsKey(job.id), next);
      return next;
    });
    selectTab(key);
  }

  /** Hides an extra tab on this device. Its content stays saved and comes back when it's added again. */
  function closeTab(key: ExtraTabKey) {
    const open = openTabs.filter((t) => t !== key);
    const closed = withTabClosed(closedTabs, key);
    setOpenTabs(open);
    setClosedTabs(closed);
    tabStorage.write(openTabsKey(job.id), open);
    tabStorage.write(closedTabsKey(job.id), closed);
    if (activeTab === key) selectTab("description");
  }

  // Take a tab request made before this Job was shown, then listen for later ones.
  useEffect(() => {
    if (initialRequest) {
      useJobTabRequest.getState().clear();
      tabStorage.write(openTabsKey(job.id), openTabs);
      tabStorage.write(closedTabsKey(job.id), closedTabs);
      tabStorage.write(lastTabKey(job.id), initialRequest);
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
      <div className="@container/header border-b px-6 py-4">
        {/*
          Two columns from 640px of pane: the badge tops the right one and
          What's next sits at its bottom, aligned right. Narrower, What's next
          drops under everything, aligned left. The buttons stay on one line:
          Cover Letter and Notes drop out where they wouldn't fit (they're
          still in the Add tab menu). All of the header's placement is here.
        */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6">
          <h1 className="col-start-1 row-start-1 truncate font-display text-lg" title={displayTitle}>
            {displayTitle}
          </h1>
          <Badge
            variant="outline"
            className={`col-start-2 row-start-1 self-start justify-self-end border-none ${statusColors[job.status] ?? ""}`}
          >
            {StatusIcon && <StatusIcon aria-hidden />}
            {statusLabel(job.status)}
          </Badge>
          <div className="col-span-2 row-start-2 flex min-w-0 flex-col gap-1 @min-[640px]/header:col-span-1">
            {displayCompany && (
              <p className="text-sm text-muted-foreground">
                {displayCompany}
              </p>
            )}
            {details.length > 0 && (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {details.map(({ icon: Icon, label, text }) => (
                  <span key={label} className="inline-flex items-center gap-1">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-label={label} />
                    {text}
                  </span>
                ))}
              </div>
            )}
            {listing.url && (
              <a
                href={listing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" />
                View original listing
              </a>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <JobResumeSelect job={job} documents={uploadedDocuments} />
            </div>
          </div>
          {nextStep && (
            <WhatsNext
              step={nextStep}
              options={route.nextStepOptions}
              onTake={takeNextStep}
              onOpenTab={showTab}
              arriving={arriving}
              optionClassName="hidden @min-[340px]/header:inline-flex @min-[640px]/header:hidden @min-[680px]/header:inline-flex"
              className="col-span-2 row-start-3 mt-4 @min-[640px]/header:col-span-1 @min-[640px]/header:col-start-2 @min-[640px]/header:row-start-2 @min-[640px]/header:mt-3 @min-[640px]/header:max-w-[26rem] @min-[640px]/header:self-end @min-[640px]/header:text-right"
            />
          )}
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => selectTab(v as TabKey)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <RouteStrip
          route={route}
          extraTabs={openTabs.filter(isClosable)}
          onAdd={showTab}
          onClose={closeTab}
          arriving={arriving && activeTab === "match_analysis"}
        />

        <TabsContent value="description" className="flex min-h-0 flex-1 flex-col">
          <JobDescriptionTab description={listing.description} />
        </TabsContent>

        <TabsContent value="resume_suggestions" className="flex min-h-0 flex-1 flex-col">
          <TailoringTab
            job={job}
            nothingToTailor={route.suggestions.state.kind === "nothing_to_tailor"}
          />
        </TabsContent>

        <TabsContent value="interview_prep" className="flex min-h-0 flex-1 flex-col">
          <InterviewPrepTab job={job} practiceRequest={practiceRequest} />
        </TabsContent>

        <TabsContent value="match_analysis" className="flex min-h-0 flex-1 flex-col">
          <MatchReportTab
            report={matchReport?.matchReport?.report}
            notice={
              matchReport && (
                <MatchReportNotice
                  freshness={matchReport.freshness}
                  resumeName={resumeName}
                  onRun={runMatchReport}
                  hasResume={hasResume}
                />
              )
            }
            madeFrom={madeFrom}
            header={matchHeader}
            failed={matchRun === "failed"}
            loading={matchReportQuery.isPending}
            loadError={
              matchReportQuery.isError
                ? { message: matchReportQuery.error.message, retry: () => void matchReportQuery.refetch() }
                : null
            }
            onRun={runMatchReport}
            isPending={runMatch.isPending}
            hasResume={hasResume}
            description={MATCH_DESCRIPTION}
          />
        </TabsContent>

        <TabsContent value="cover_letter_suggestions" className="flex min-h-0 flex-1 flex-col">
          <CoverLetterTab
            job={job}
            hasResume={hasResume}
            matchReportRunning={matchRun === "running"}
            onRunMatchReport={runMatchReport}
          />
        </TabsContent>

        <TabsContent value="notes" className="flex min-h-0 flex-1 flex-col">
          <NotesTab userJobId={job.id} content={job.notes} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
