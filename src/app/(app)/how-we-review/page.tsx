import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { GUIDE_SECTIONS, type GuideItem } from "@/lib/resume-review/guide";
import { CHECK_SOURCES, SOURCES, type SourceId } from "@/lib/resume-review/sources";
import { BRAND_NAME } from "@/lib/brand";
import { GuideContents } from "@/components/resume-review/guide-contents";

export const metadata: Metadata = {
  title: "How we review resumes",
  description: `What ${BRAND_NAME}'s resume review checks for, and why.`,
};

/** The page's scroll area, which the contents rail watches to highlight the section in view. */
const SCROLLER_ID = "guide-scroll";

/** The sources behind a group of checks, once each, in the order they're listed. */
function sourcesFor(items: GuideItem[]): SourceId[] {
  return [...new Set(items.flatMap((i) => i.checks.flatMap((c) => CHECK_SOURCES[c] ?? [])))];
}

export default function HowWeReviewPage() {
  return (
    // `relative` keeps absolutely positioned descendants (the links' sr-only
    // "opens in a new tab" text) inside this scroll area. Without it they're
    // placed against the viewport and stretch the document, giving the page a
    // second scroll bar.
    <div id={SCROLLER_ID} className="relative h-full overflow-y-auto">
      <article className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-6 sm:px-8 sm:py-10">
        <header className="flex max-w-3xl flex-col gap-3">
          <h1 className="font-display text-2xl">How we review resumes</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The resume review looks at your resume the way screening software and recruiters do, without a
            particular job in mind. Some checks are rules that always give the same answer; others are AI judgment.
            Each finding is marked <strong className="text-foreground">Good</strong>,{" "}
            <strong className="text-foreground">Could improve</strong> or{" "}
            <strong className="text-foreground">Fix this</strong>. Suggested rewrites never add anything your resume
            doesn&apos;t say: they leave [placeholders] for details only you know, so use them only if they&apos;re
            true.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
          <GuideContents
            sections={GUIDE_SECTIONS.map(({ id, title }) => ({ id, title }))}
            scrollerId={SCROLLER_ID}
          />

          <div className="flex flex-col gap-6">
            {GUIDE_SECTIONS.map((section) => {
              const sources = sourcesFor(section.items);
              return (
                <section
                  key={section.id}
                  id={section.id}
                  aria-labelledby={`${section.id}-title`}
                  className="flex scroll-mt-6 flex-col gap-5 rounded-2xl border-[1.5px] bg-card p-5 text-card-foreground sm:p-7"
                >
                  <div className="flex flex-col gap-2">
                    <h2 id={`${section.id}-title`} className="text-lg font-bold">
                      {section.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">{section.intro}</p>
                  </div>
                  <dl className="flex flex-col gap-4">
                    {section.items.map((item) => (
                      <div key={item.title} className="flex flex-col gap-1">
                        <dt className="text-sm font-bold">{item.title}</dt>
                        <dd className="text-sm leading-relaxed">{item.text}</dd>
                      </div>
                    ))}
                  </dl>
                  {sources.length > 0 && (
                    <div className="flex flex-col gap-3 rounded-md bg-muted p-4">
                      <p className="text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                        Read further
                      </p>
                      <ul className="flex flex-col gap-3">
                        {sources.map((id) => {
                          const source = SOURCES[id];
                          return (
                            <li key={id} className="flex flex-col gap-0.5 text-sm">
                              <p>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold underline-offset-4 hover:underline"
                                >
                                  {source.title}
                                  <ExternalLink className="ml-1 inline h-3 w-3 align-baseline" aria-hidden />
                                  <span className="sr-only">(opens in a new tab)</span>
                                </a>
                                <span className="text-muted-foreground">
                                  {" "}
                                  · {source.publisher}
                                  {"year" in source && source.year ? `, ${source.year}` : ""}
                                </span>
                              </p>
                              <p className="leading-relaxed text-muted-foreground">{source.shows}</p>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </article>
    </div>
  );
}
