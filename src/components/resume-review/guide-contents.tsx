"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** How far below the top of the scroll area a section's heading counts as "in view". */
const ACTIVE_OFFSET = 96;

/**
 * The section names on the "How we review resumes" page: a sticky rail on wide
 * screens, a row of chips on narrow ones. Highlights the section in view in
 * the element with id `scrollerId`, the page's scroll area.
 */
export function GuideContents({
  sections,
  scrollerId,
}: {
  sections: { id: string; title: string }[];
  scrollerId: string;
}) {
  const [activeId, setActiveId] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    const scroller = document.getElementById(scrollerId);
    if (!scroller) {
      if (process.env.NODE_ENV !== "production") {
        throw new Error(`GuideContents: no scroll area with id "${scrollerId}"`);
      }
      return;
    }
    // One getBoundingClientRect per section per scroll event: cheap enough to skip throttling.
    const update = () => {
      const top = scroller.getBoundingClientRect().top + ACTIVE_OFFSET;
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      let current = sections[0]?.id;
      for (const { id } of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= top) current = id;
      }
      setActiveId(atBottom ? sections.at(-1)?.id : current);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, [sections, scrollerId]);

  return (
    <nav aria-label="Sections" className="lg:sticky lg:top-10 lg:self-start">
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-0.5">
        {sections.map((s) => {
          const active = s.id === activeId;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={active ? "location" : undefined}
                className={cn(
                  "block rounded-full border px-3 py-1 text-sm font-medium transition-colors lg:rounded-md lg:border-transparent lg:py-1.5",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {s.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
