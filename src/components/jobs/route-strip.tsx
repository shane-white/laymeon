"use client";

import { Fragment, type ReactNode } from "react";
import { AlertTriangle, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CheckCircle } from "@/components/check-circle";
import { RatingDot, type RatingFill } from "@/components/rating-dot";
import { TONE_TEXT, type Tone } from "@/components/status-colors";
import type { ExtraTabKey, Route, StopKey, TabKey } from "@/lib/job-tabs";
import type { InterviewPrepStopState, MatchState, SuggestionsState } from "@/lib/job-tabs";
import type { OverallLabel } from "@/lib/match-report/schema";
import { cn, plural } from "@/lib/utils";

/** The tab each Stop opens. */
const STOP_TAB: Record<StopKey, TabKey> = {
  match: "match_analysis",
  suggestions: "resume_suggestions",
  interview_prep: "interview_prep",
};

const STOP_LABEL: Record<StopKey, string> = {
  match: "Resume Match",
  suggestions: "Tailoring",
  interview_prep: "Interview Prep",
};

/** The extra tabs, as the Add tab menu describes them. */
export const EXTRA_TAB_INFO: Record<ExtraTabKey, { label: string; description: string }> = {
  cover_letter_suggestions: {
    label: "Cover Letter",
    description: "Ideas for a cover letter for this Job, from your Resume and Career Story.",
  },
  notes: { label: "Notes", description: "Your own notes on this Job: contacts, dates, what you heard." },
};

/**
 * How a Stop's state reads: its word, the tone of its symbol, and what the
 * marker shows. `busy` spins; `attention` is an Earlier version, another Resume, or failed.
 */
interface StopStatus {
  text: string;
  /** A longer line for the tooltip, when the word needs it. */
  detail?: string;
  tone: Tone | null;
  dot?: RatingFill;
  marker: "number" | "busy" | "attention" | "done";
}

const RATING: Record<OverallLabel, { text: string; tone: Tone; fill: RatingFill }> = {
  perfect: { text: "Perfect", tone: "good", fill: "perfect" },
  strong: { text: "Strong", tone: "good", fill: "full" },
  partial: { text: "Partial", tone: "partial", fill: "half" },
  weak: { text: "Weak", tone: "absent", fill: "empty" },
};

/**
 * A Match Report or Suggestions that no longer match the Job's Resume: an
 * Earlier version, or made from another Resume. `detail` says what changed.
 */
function freshnessStatus(kind: "earlier_version" | "other_resume", detail: string): StopStatus {
  return { text: kind === "earlier_version" ? "Earlier version" : "Other Resume", detail, tone: "partial", marker: "attention" };
}

function matchStatus(state: MatchState): StopStatus {
  switch (state.kind) {
    case "not_run":
      return { text: "Not run", tone: null, marker: "number" };
    case "running":
      return { text: "Running…", tone: null, marker: "busy" };
    case "failed":
      return { text: "Failed", detail: "The Match Report didn't finish. Try again.", tone: "problem", marker: "attention" };
    case "older_analysis":
      return { text: "Older analysis", detail: "Run it again for a rated report.", tone: "partial", marker: "attention" };
    case "rated": {
      const r = RATING[state.label];
      return { text: r.text, detail: `${r.text} match`, tone: r.tone, dot: r.fill, marker: "done" };
    }
    case "earlier_version":
      return freshnessStatus(state.kind, "Your Resume has changed since this report was made.");
    case "other_resume":
      return freshnessStatus(state.kind, "Made from another Resume than the one this Job uses now.");
  }
}

function suggestionsStatus(state: SuggestionsState): StopStatus {
  switch (state.kind) {
    case "waiting_on_match":
      return { text: "Waiting on Match", tone: null, marker: "number" };
    case "not_started":
      return {
        text: "Not started",
        detail:
          state.toStrengthen > 0 ? `${plural(state.toStrengthen, "Requirement")} to strengthen.` : undefined,
        tone: null,
        marker: "number",
      };
    case "preparing":
      return { text: "Preparing…", tone: null, marker: "busy" };
    case "to_decide":
      return { text: `${state.count} to decide`, detail: `${plural(state.count, "Suggestion")} to decide.`, tone: null, marker: "number" };
    case "all_decided":
      return { text: "All decided", tone: "good", marker: "done" };
    case "nothing_to_tailor":
      return { text: "Nothing to tailor", tone: "good", marker: "done" };
    case "earlier_version":
      return freshnessStatus(state.kind, "The Match Report or Resume has changed since these Suggestions were made.");
    case "other_resume":
      return freshnessStatus(state.kind, "The Match Report was made from another Resume than the one this Job uses now.");
  }
}

function interviewPrepStatus(state: InterviewPrepStopState): StopStatus {
  switch (state.kind) {
    case "not_started":
      return { text: "Not started", tone: null, marker: "number" };
    case "researching":
      return { text: "Researching…", tone: null, marker: "busy" };
    case "ready":
      return { text: "Ready", tone: "good", marker: "done" };
    case "hints_earlier_version":
      return {
        text: "Hints: Earlier version",
        detail: "Your Career Story has changed since some Practice hints were written.",
        tone: "partial",
        marker: "done",
      };
  }
}

/** Each Stop's status, in Route order. */
function stopStatuses(route: Route): { key: StopKey; status: StopStatus; finished: boolean }[] {
  return [
    { key: "match", status: matchStatus(route.match.state), finished: route.match.finished },
    { key: "suggestions", status: suggestionsStatus(route.suggestions.state), finished: route.suggestions.finished },
    {
      key: "interview_prep",
      status: interviewPrepStatus(route.interviewPrep.state),
      finished: route.interviewPrep.finished,
    },
  ];
}

/** The Stop's marker: its number in a ring, a check once finished, a spinner while it runs. */
function Marker({ number, status, finished }: { number: number; status: StopStatus; finished: boolean }) {
  const base = "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums";
  if (status.marker === "busy") {
    return (
      <span aria-hidden className={cn(base, "border-[1.5px] border-mist/70 text-muted-foreground")}>
        <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
      </span>
    );
  }
  if (finished) return <CheckCircle size="sm" />;
  if (status.marker === "attention") {
    return (
      <span aria-hidden className={cn(base, "border-[1.5px] border-current", TONE_TEXT[status.tone ?? "partial"])}>
        {number}
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(base, "border-[1.5px] border-mist/70 text-muted-foreground")}>
      {number}
    </span>
  );
}

/**
 * The Stop's status word, with its symbol, under the Stop's name. Shown once
 * the pane has room for all three; read out with the tab's name always.
 */
function StatusText({ status }: { status: StopStatus }) {
  const icon = status.dot ? (
    <RatingDot fill={status.dot} className="size-2.5 border-2" />
  ) : status.marker === "attention" ? (
    <AlertTriangle aria-hidden className="size-3" />
  ) : null;
  return (
    <span
      className={cn(
        "sr-only items-center gap-1 text-xs leading-4 font-normal @lg/route:not-sr-only @lg/route:inline-flex",
        status.tone ? TONE_TEXT[status.tone] : "text-muted-foreground",
      )}
    >
      <span className="sr-only">, </span>
      {icon}
      {status.text}
    </span>
  );
}

/** A stretch of the line between two points of the Route: sage once both ends are finished. */
function Segment({ filled, draw = false }: { filled: boolean; draw?: boolean }) {
  return (
    <span
      aria-hidden
      data-filled={filled}
      className={cn(
        "h-0.5 min-w-2 flex-1 rounded-full transition-colors duration-500 @2xl/route:min-w-4",
        filled ? "bg-sage" : "bg-mist/40",
        draw && "animate-route-draw",
      )}
    />
  );
}

/**
 * Every tab in the strip fills the strip's height and draws its underline on
 * the strip's bottom edge, with its focus ring inset, so nothing pokes out of
 * the scrolling row.
 */
const TRIGGER = "h-full flex-none focus-visible:-outline-offset-3 group-data-[orientation=horizontal]/tabs:after:bottom-0";

interface RouteStripProps {
  route: Route;
  /** The extra tabs open on this device, in order. */
  extraTabs: ExtraTabKey[];
  onAdd: (tab: ExtraTabKey) => void;
  onClose: (tab: ExtraTabKey) => void;
  /** A new Perfect or Strong report is arriving: the line draws into the ① marker. */
  arriving?: boolean;
}

/**
 * The Job's tabs as a route: Description as the starting point, then the
 * three numbered Stops joined by a line that fills in between finished
 * Stops, then the extra tabs and the Add tab menu. Goes inside `Tabs`.
 */
export function RouteStrip({ route, extraTabs, onAdd, onClose, arriving = false }: RouteStripProps) {
  const stops = stopStatuses(route);
  const addable = (Object.keys(EXTRA_TAB_INFO) as ExtraTabKey[]).filter((t) => !extraTabs.includes(t));

  return (
    <TooltipProvider delayDuration={400}>
      <div className="@container/route flex min-w-0 items-center gap-1 overflow-x-auto border-b px-1.5">
        <TabsList variant="line" className="min-w-max flex-1 justify-start gap-0 py-0 group-data-[orientation=horizontal]/tabs:h-12">
          <TabsTrigger value="description" className={cn(TRIGGER, "px-1.5")}>
            Description
          </TabsTrigger>
          {stops.map(({ key, status, finished }, i) => (
            <Fragment key={key}>
              <Segment filled={route.line[key]} draw={arriving && key === "match"} />
              <StopTab number={i + 1} label={STOP_LABEL[key]} value={STOP_TAB[key]} status={status} finished={finished} />
            </Fragment>
          ))}
          {extraTabs.length > 0 && <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-border" />}
          {extraTabs.map((tab) => (
            <ExtraTab key={tab} tab={tab} onClose={() => onClose(tab)} />
          ))}
        </TabsList>
        {addable.length > 0 && <AddTabMenu tabs={addable} onAdd={onAdd} />}
      </div>
    </TooltipProvider>
  );
}

function StopTab({
  number,
  label,
  value,
  status,
  finished,
}: {
  number: number;
  label: string;
  value: TabKey;
  status: StopStatus;
  finished: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TabsTrigger value={value} className={cn(TRIGGER, "gap-2 px-1.5")} data-finished={finished}>
          <Marker number={number} status={status} finished={finished} />
          <span className="flex flex-col items-start leading-5">
            <span>{label}</span>
            <StatusText status={status} />
          </span>
        </TabsTrigger>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}: {status.detail ?? status.text}
      </TooltipContent>
    </Tooltip>
  );
}

/** An extra tab, with a button that closes it. Delete or Backspace on the tab closes it too. */
function ExtraTab({ tab, onClose }: { tab: ExtraTabKey; onClose: () => void }) {
  const { label } = EXTRA_TAB_INFO[tab];
  return (
    <span className="group/extra relative inline-flex h-full flex-none items-center">
      <TabsTrigger
        value={tab}
        className={cn(TRIGGER, "pr-6 pl-1.5")}
        onKeyDown={(e) => {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onClose();
          }
        }}
      >
        {label}
      </TabsTrigger>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Close ${label}`}
        title={`Close ${label}. Its content stays saved.`}
        className="absolute right-0.5 size-5 text-muted-foreground opacity-60 hover:text-foreground hover:opacity-100 focus-visible:opacity-100 group-hover/extra:opacity-100"
        onClick={onClose}
      >
        <X className="size-3.5" />
      </Button>
    </span>
  );
}

function AddTabMenu({ tabs, onAdd }: { tabs: ExtraTabKey[]; onAdd: (tab: ExtraTabKey) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" title="Add tab" className="h-7 shrink-0 gap-1 px-1.5 text-muted-foreground hover:text-foreground">
          <Plus className="size-3.5" />
          <span className="sr-only @4xl/route:not-sr-only">Add tab</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        {tabs.map((tab) => (
          <AddTabItem key={tab} {...EXTRA_TAB_INFO[tab]} onSelect={() => onAdd(tab)} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AddTabItem({ label, description, onSelect }: { label: string; description: string; onSelect: () => void }): ReactNode {
  return (
    <DropdownMenuItem className="flex-col items-start gap-0.5 py-2" onSelect={onSelect}>
      <span className="font-medium">{label}</span>
      <span className="text-xs text-muted-foreground">{description}</span>
    </DropdownMenuItem>
  );
}
