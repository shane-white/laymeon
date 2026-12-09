import { BRAND_NAME } from "@/lib/brand";

/**
 * The slides of the feature tour deck (/tour), in the landing page's order.
 *
 * Each slide shows one recording. Put the file in public/marketing/deck/ and set
 * `media` to its path: a .gif plays as an image, a .mp4 or .webm as a muted,
 * looping video (much smaller than a GIF for the same clip). Give a video a
 * `poster`, a still frame shown until it plays, and in its place where a phone
 * won't autoplay video (such as iOS Low Power Mode). Without `media` the slide
 * shows a placeholder with `record`, a note on what the clip should show.
 */
export type DeckSlide = {
  id: string;
  /** The sign: the feature's name, as on the landing page's stops. */
  name: string;
  /** The stop color, one of the four line tones or paper. */
  color: string;
  statement: string;
  detail: string;
  media?: string;
  /** A still from the video, shown until it plays or when it can't. */
  poster?: string;
  /** Alt text for the recording. */
  alt: string;
  /** What the recording should show; appears on the placeholder only. */
  record: string;
};

export const DECK_SLIDES: DeckSlide[] = [
  {
    id: "documents",
    name: "Documents",
    color: "var(--sage)",
    statement: "Bring what you already have.",
    detail:
      "Upload resumes and cover letters as PDF, DOCX or DOC, or write them here. Add Example Work for the projects a resume never has room for.",
    media: "/marketing/deck/documents.mp4",
    poster: "/marketing/deck/documents.webp",
    alt: "Uploading a resume and writing a piece of Example Work in the Documents screen.",
    record:
      "Drop a PDF resume into Documents, then open a new Example Work and type a sentence or two.",
  },
  {
    id: "career-story",
    name: "Career Story",
    color: "var(--paper)",
    statement: "One full account of everything you've done.",
    detail: `${BRAND_NAME} reads every Document and builds your Career Story: jobs, accomplishments, skills and education. Correct anything, and your changes stay through every Rebuild.`,
    media: "/marketing/deck/career-story.mp4",
    poster: "/marketing/deck/career-story.webp",
    alt: "A Career Story being built from Documents, then one accomplishment edited by hand.",
    record:
      "Start from an empty Career Story, click Build my Career Story and let it fill in, then scroll to the accomplishments and edit one.",
  },
  {
    id: "jobs",
    name: "Jobs",
    color: "var(--mist)",
    statement: "Every job you're chasing, in one place.",
    detail:
      "Paste a job's link or its text and it's imported for you. Move each Job from Interested to Applied, Interviewing and Closed as your search goes on.",
    media: "/marketing/deck/jobs.mp4",
    poster: "/marketing/deck/jobs.webp",
    alt: "Importing a Job from its pasted text, then moving it from Interested to Applied.",
    record:
      "Paste a job's text into Add job, wait for the import, then move the new Job from Interested to Applied.",
  },
  {
    id: "match-report",
    name: "Match Report",
    color: "var(--rust)",
    statement: "See exactly how you fit each job.",
    detail:
      "Each Requirement is rated strong, partial or missing, with Evidence quoted word for word from your own Documents. Where there's no Evidence, it tells you.",
    media: "/marketing/deck/match-report.mp4",
    poster: "/marketing/deck/match-report.webp",
    alt: "A Match Report arriving, with Requirements rated and Evidence quoted from Documents.",
    record:
      "Click Run Match Report on a Job's Resume Match tab and let the report arrive, then scroll to the Requirements to show strong ones with their Evidence and missing ones with what's in the Career Story.",
  },
  {
    id: "tailoring",
    name: "Tailoring",
    color: "var(--cyan)",
    statement: "Every edit is yours to make.",
    detail:
      "Work through Suggestions one at a time, each aimed at a Requirement and backed by Evidence. Accept, edit or reject it, or say you don't have it.",
    media: "/marketing/deck/tailoring.mp4",
    poster: "/marketing/deck/tailoring.webp",
    alt: "Working through Tailoring: saying you don't have one Requirement, editing one Suggestion and accepting another.",
    record:
      "Step through three Suggestions: mark one I don't have this, Edit one, and Accept one. Finish on the updated Resume.",
  },
  {
    id: "interview-prep",
    name: "Interview Prep",
    color: "var(--amber)",
    statement: "Walk in ready.",
    detail: `${BRAND_NAME} researches the company and how it interviews, then builds Practice cards with hints drawn from your own experience.`,
    media: "/marketing/deck/interview-prep.mp4",
    poster: "/marketing/deck/interview-prep.webp",
    alt: "Interview Prep research on how the role interviews, then flipping a Practice card to see its hint.",
    record:
      "Show the interview process research, then open a Deck, flip a Practice card and mark it Feels good.",
  },
  {
    id: "chat",
    name: "Chat",
    color: "var(--sage)",
    statement: "A chat that knows this job, and only this job.",
    detail:
      "Every Job has its own chat, so answers never mix up one job with another. Ask about the company or the role, and it can search the web, move the Job along or add a question to your Practice cards for you.",
    media: "/marketing/deck/chat.mp4",
    poster: "/marketing/deck/chat.webp",
    alt: "Asking a Job's chat which projects fit the role, then having it move the Job to Interviewing and add a Practice card.",
    record:
      "Set a Job to Applied, open its chat and ask which of your projects fit the role, then ask it to move the Job to Interviewing and add a question to practice.",
  },
];

/** The closing slide: the landing page's promise and its one action. */
export const DECK_CLOSE = {
  title: "Nothing invented.",
  lede: `Generic AI writers fill a resume with experience that sounds right. ${BRAND_NAME} works only from what you've actually done.`,
  rules: [
    {
      lead: "Every claim has a source.",
      body: "Evidence is quoted word for word from your own Documents.",
    },
    {
      lead: "Gaps stay gaps.",
      body: "When a job asks for something you don't have, you hear it plainly.",
    },
    {
      lead: "You make every Decision.",
      body: "Nothing reaches your Resume until you accept it, and you can undo it.",
    },
  ],
  cta: "Get started",
};
