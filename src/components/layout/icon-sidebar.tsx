"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type RefObject,
} from "react";
import {
  BookUser,
  Briefcase,
  FileText,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { clearJobChats } from "@/lib/chat/job-chat-store";
import {
  SIDEBAR_STOPS,
  stopForPath,
  tripBetween,
  type SidebarStopKey,
  type Trip,
} from "@/lib/sidebar-line";

/*
 * The icon sidebar as a transit line (DESIGN.md, "Sidebar line"). Back to
 * front: the line, the capsule, the opaque marker discs, the active fills,
 * then the links' icons and labels. The discs hide the capsule whenever it
 * sits under a stop, so it is seen only on the line between stops.
 */

const ICONS: Record<SidebarStopKey, LucideIcon> = {
  jobs: Briefcase,
  documents: FileText,
  career_story: BookUser,
};

/** One stop's row: its marker and the label under it. */
const ROW = 70;
const MARKER = 40;
const FILL = 44;
const CAPSULE = { width: 14, height: 30 };
const WINDOW = { width: 6, height: 13 };

const rowOf = (key: SidebarStopKey) =>
  SIDEBAR_STOPS.findIndex((s) => s.key === key);

const REDUCE_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToReduceMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCE_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeToReduceMotion,
    () => window.matchMedia(REDUCE_MOTION).matches,
    () => false,
  );
}

/**
 * The active stop. A click picks it at once, before the next page loads; the
 * pick holds until the path changes, and then the path decides again.
 */
function useActiveStop() {
  const pathname = usePathname();
  const [picked, setPicked] = useState<{
    key: SidebarStopKey;
    from: string;
  } | null>(null);
  const active =
    picked && picked.from === pathname ? picked.key : stopForPath(pathname);
  return {
    active,
    pick: (key: SidebarStopKey) => setPicked({ key, from: pathname }),
  };
}

interface LineState {
  /** The stop whose fill shows, or null on a page with no stop. */
  active: SidebarStopKey | null;
  /** Where the capsule is: the active stop, or the one it last served. */
  at: SidebarStopKey;
  /** The change that led here, or null when it should not animate. */
  trip: Trip | null;
}

/**
 * Follows the active stop and keeps the trip that got there. The state is
 * adjusted during render, so the first frame with the new stop already has
 * the trip's transitions. Nothing animates on first paint or when arriving
 * from a page with no stop: the new fill simply appears.
 */
function useLine(
  active: SidebarStopKey | null,
  reducedMotion: boolean,
  root: RefObject<HTMLElement | null>,
): LineState {
  const [line, setLine] = useState<LineState>(() => ({
    active,
    at: active ?? SIDEBAR_STOPS[0].key,
    trip: null,
  }));
  // Clear the trip once its transitions have played, so they don't linger on
  // the stops: hovering an idle stop then always changes it at once. A newer
  // trip cancels these transitions and clears its own.
  useEffect(() => {
    const trip = line.trip;
    const el = root.current;
    if (!trip || !el) return;
    let live = true;
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)).then(
      () => {
        if (live) setLine((l) => (l.trip === trip ? { ...l, trip: null } : l));
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [line.trip, root]);
  if (line.active !== active) {
    const trip = tripBetween(line.active, active, reducedMotion);
    const next = {
      active,
      at: active ?? line.at,
      trip: line.active === null || trip.fade === 0 ? null : trip,
    };
    setLine(next);
    return next;
  }
  return line;
}

/** How a stop's fill and icon color change on this trip. */
function fadeFor(trip: Trip | null, arriving: boolean, property: string) {
  if (!trip) return "none";
  if (!arriving) return `${property} ${trip.fade}ms ease-in`;
  return `${property} ${trip.fade}ms ease-out ${trip.travels ? trip.arrive : 0}ms`;
}

/** A plain left click: modified clicks open elsewhere and leave this page on its stop. */
function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

function TransitLine() {
  const { active, pick } = useActiveStop();
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const line = useLine(active, reducedMotion, root);
  const at = SIDEBAR_STOPS[rowOf(line.at)];

  return (
    <div ref={root} className="relative w-full">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <span
          className="absolute left-1/2 w-0.5 -translate-x-1/2 bg-paper/20"
          style={{ top: MARKER / 2, height: ROW * (SIDEBAR_STOPS.length - 1) }}
        />
        <span
          className="absolute left-1/2 flex items-center justify-center rounded-full bg-paper shadow-[0_4px_8px_-2px_rgb(0_0_0/0.6)]"
          style={{
            width: CAPSULE.width,
            height: CAPSULE.height,
            marginLeft: -CAPSULE.width / 2,
            top: (MARKER - CAPSULE.height) / 2,
            transform: `translateY(${rowOf(line.at) * ROW}px)`,
            transition: line.trip?.travels
              ? `transform ${line.trip.travel}ms ${line.trip.ease}`
              : "none",
          }}
        >
          <span
            className="rounded-full"
            style={{
              width: WINDOW.width,
              height: WINDOW.height,
              background: `var(--${at.color})`,
            }}
          />
        </span>
        {SIDEBAR_STOPS.map((stop, i) => (
          <span
            key={stop.key}
            className="absolute left-1/2 rounded-full border-2 border-paper/30 bg-sidebar"
            style={{
              width: MARKER,
              height: MARKER,
              marginLeft: -MARKER / 2,
              top: i * ROW,
            }}
          />
        ))}
        {SIDEBAR_STOPS.map((stop, i) => {
          const on = stop.key === line.active;
          return (
            <span
              key={stop.key}
              className="absolute left-1/2 rounded-full border-[3px] border-paper"
              style={{
                width: FILL,
                height: FILL,
                marginLeft: -FILL / 2,
                top: i * ROW - (FILL - MARKER) / 2,
                background: `var(--${stop.color})`,
                opacity: on ? 1 : 0,
                transition: fadeFor(line.trip, on, "opacity"),
              }}
            />
          );
        })}
      </div>
      <ul className="relative">
        {SIDEBAR_STOPS.map((stop) => {
          const Icon = ICONS[stop.key];
          const on = stop.key === line.active;
          return (
            <li key={stop.key} className="relative" style={{ height: ROW }}>
              <Link
                href={stop.path}
                onClick={(e) => {
                  if (isPlainClick(e)) pick(stop.key);
                }}
                aria-current={on ? "page" : undefined}
                className="group mx-auto flex w-fit flex-col items-center rounded-md"
              >
                <span
                  className={cn(
                    "flex items-center justify-center",
                    !on && "text-mist group-hover:text-paper",
                  )}
                  style={{
                    width: MARKER,
                    height: MARKER,
                    color: on ? `var(--${stop.onColor})` : undefined,
                    transition: fadeFor(line.trip, on, "color"),
                  }}
                >
                  <Icon aria-hidden className="size-4" />
                </span>
                <span
                  className={cn(
                    "mt-1.5 bg-sidebar px-1 text-[11px] leading-tight whitespace-nowrap",
                    on
                      ? "font-bold text-paper"
                      : "text-mist group-hover:text-paper",
                  )}
                >
                  {stop.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function IconSidebar() {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearJobChats();
    router.push("/login");
  }

  return (
    <TooltipProvider delayDuration={0}>
      <nav
        aria-label="Main"
        className="flex h-full w-20 shrink-0 flex-col items-center border-r border-sidebar-border bg-sidebar py-3 text-sidebar-foreground"
      >
        <Image
          src="/marketing/icon.svg"
          alt={BRAND_NAME}
          width={32}
          height={32}
          className="mb-4 size-8"
        />
        <TransitLine />
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={handleLogout}
              aria-label="Log out"
              className="mt-auto flex h-9 w-9 items-center justify-center rounded-md text-mist transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Log out</TooltipContent>
        </Tooltip>
      </nav>
    </TooltipProvider>
  );
}
