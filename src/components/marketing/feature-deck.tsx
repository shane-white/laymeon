"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowLeft, ArrowRight, Film } from "lucide-react";
import { BRAND_NAME } from "@/lib/brand";
import { DECK_CLOSE, DECK_SLIDES, type DeckSlide } from "./deck-slides";
import { LOGO_BAND } from "./wordmark";
import styles from "./feature-deck.module.css";

const SITE_URL = "https://laymeon.com";

/** Intro, one slide per feature, then the close. */
const SLIDE_IDS = ["intro", ...DECK_SLIDES.map((s) => s.id), "close"];
const LAST = SLIDE_IDS.length - 1;

/* The slide lives in the URL hash, so /tour#match-report opens on that slide. */
function indexFromHash() {
  const i = SLIDE_IDS.indexOf(window.location.hash.slice(1));
  return i < 0 ? 0 : i;
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const LINE_COLORS = ["var(--rust)", "var(--amber)", "var(--sage)", "var(--cyan)"];

type Lines = { w: number; h: number; paths: string[]; width: number };

/**
 * The logo's four lines, carried out of its sides: left to the deck's edge, and
 * right until they turn up and leave through the top before the slide counter.
 */
function HeaderLines() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [lines, setLines] = useState<Lines | null>(null);

  useLayoutEffect(() => {
    const header = svgRef.current?.parentElement;
    const logo = header?.querySelector("[data-deck-logo]");
    const counter = header?.querySelector("[data-deck-counter]");
    if (!header || !logo || !counter) return;

    const measure = () => {
      const base = header.getBoundingClientRect();
      const lg = logo.getBoundingClientRect();
      const ct = counter.getBoundingClientRect();
      // Each line is a quarter of the band the logo's lines fill.
      const lw = (lg.height * (LOGO_BAND.bottom - LOGO_BAND.top)) / 4;
      const by = lg.top - base.top + lg.height * ((LOGO_BAND.top + LOGO_BAND.bottom) / 2);
      const logoL = lg.left - base.left;
      const logoR = lg.right - base.left;
      const R = lw * 4;
      // Where the center of the bundle turns, leaving a gap before the counter.
      const cx = Math.max(logoR + lw, ct.left - base.left - 24 - R - lw * 2);

      const paths = LINE_COLORS.map((_, i) => {
        // Line 0 (rust) is on top going right, so on the inside of the turn.
        const off = lw * (1.5 - i);
        const y = by - off;
        const r = R - off;
        const x = cx + r;
        return [
          `M0,${y} L${logoL + 0.5},${y}`,
          `M${logoR - 0.5},${y} L${cx},${y}`,
          `A${r},${r} 0 0 0 ${x},${by - R}`,
          `L${x},-2`,
        ].join(" ");
      });
      setLines({ w: base.width, h: base.height, paths, width: lw });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(logo);
    return () => observer.disconnect();
  }, []);

  return (
    <svg
      ref={svgRef}
      className={styles.headerLines}
      width={lines?.w ?? 0}
      height={lines?.h ?? 0}
      viewBox={lines ? `0 0 ${lines.w} ${lines.h}` : undefined}
      aria-hidden
    >
      {lines && (
        <g fill="none" strokeWidth={lines.width} strokeLinecap="butt">
          {lines.paths.map((d, i) => (
            <path key={LINE_COLORS[i]} d={d} stroke={LINE_COLORS[i]} />
          ))}
        </g>
      )}
    </svg>
  );
}

const REDUCE_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToReduceMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCE_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function Recording({ slide }: { slide: DeckSlide }) {
  const reduceMotion = useSyncExternalStore(
    subscribeToReduceMotion,
    () => window.matchMedia(REDUCE_MOTION).matches,
    () => false,
  );

  if (!slide.media) {
    return (
      <div className={styles.placeholder} role="img" aria-label={slide.alt}>
        <Film aria-hidden className={styles.placeholderIcon} />
        <p className={styles.placeholderTitle}>Recording goes here</p>
        <p className={styles.placeholderNote}>{slide.record}</p>
        <code className={styles.placeholderPath}>public/marketing/deck/{slide.id}.mp4</code>
      </div>
    );
  }
  if (/\.(mp4|webm)$/i.test(slide.media)) {
    return (
      <video
        className={styles.media}
        src={slide.media}
        poster={slide.poster}
        // With reduced motion asked for, wait on the poster with controls instead of looping.
        autoPlay={!reduceMotion}
        controls={reduceMotion}
        muted
        loop
        playsInline
        preload="auto"
        aria-label={slide.alt}
      />
    );
  }
  // A plain img: next/image would re-encode the GIF and stop it playing.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={styles.media} src={slide.media} alt={slide.alt} />;
}

export function FeatureDeck() {
  const index = useSyncExternalStore(subscribeToHash, indexFromHash, () => 0);
  // Bumped on every move, so a recording restarts from its first frame.
  const [visit, setVisit] = useState(0);
  const touchX = useRef<number | null>(null);

  const go = useCallback((next: number) => {
    const i = Math.max(0, Math.min(LAST, next));
    setVisit((v) => v + 1);
    // replaceState, not location.hash: in an iframe a new history entry would
    // take over the host page's Back button.
    const { pathname, search } = window.location;
    history.replaceState(null, "", i === 0 ? pathname + search : `#${SLIDE_IDS[i]}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(index + 1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") go(index - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(LAST);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  const feature = DECK_SLIDES[index - 1];
  const label = `${index + 1} of ${SLIDE_IDS.length}`;

  return (
    <div
      className={styles.deck}
      aria-roledescription="carousel"
      aria-label={`${BRAND_NAME} feature tour`}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 48) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <header className={styles.top}>
        <a href={SITE_URL} target="_blank" rel="noopener" className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            data-deck-logo
            src="/marketing/title_logo.svg"
            alt={BRAND_NAME}
            width={626}
            height={120}
            className={styles.logo}
          />
        </a>
        <p className={styles.counter} data-deck-counter aria-hidden>
          {String(index + 1).padStart(2, "0")} / {String(SLIDE_IDS.length).padStart(2, "0")}
        </p>
        <HeaderLines />
      </header>

      <main
        key={index}
        className={styles.slide}
        aria-roledescription="slide"
        aria-label={label}
        aria-live="polite"
      >
        {index === 0 && (
          <div className={styles.intro}>
            <p className={styles.kicker}>Take the tour</p>
            <h1 className={styles.introTitle}>Your next job is already in your story.</h1>
            <p className={styles.introLede}>
              {BRAND_NAME}{" "}turns the resumes, cover letters and project write-ups you already
              have into one Career Story, then shows how you fit every job you&apos;re chasing,
              using only what you&apos;ve really done.
            </p>
            <button type="button" className={styles.ticket} onClick={() => go(1)}>
              Start the tour
              <ArrowRight aria-hidden className={styles.icon} />
            </button>
          </div>
        )}

        {feature && (
          <div
            className={styles.feature}
            style={{ "--stop": feature.color } as React.CSSProperties}
          >
            <div className={styles.copy}>
              <h2 className={styles.sign}>{feature.name}</h2>
              <p className={styles.statement}>{feature.statement}</p>
              <p className={styles.detail}>{feature.detail}</p>
            </div>
            <div className={styles.stage}>
              <div className={styles.screen}>
                <Recording key={visit} slide={feature} />
              </div>
            </div>
          </div>
        )}

        {index === LAST && (
          <div className={styles.close}>
            <h2 className={styles.closeTitle}>{DECK_CLOSE.title}</h2>
            <p className={styles.closeLede}>{DECK_CLOSE.lede}</p>
            <ul className={styles.rules}>
              {DECK_CLOSE.rules.map((r) => (
                <li key={r.lead}>
                  <strong>{r.lead}</strong> {r.body}
                </li>
              ))}
            </ul>
            <a
              href={`${SITE_URL}/signup`}
              target="_blank"
              rel="noopener"
              className={styles.ticket}
            >
              {DECK_CLOSE.cta}
              <ArrowRight aria-hidden className={styles.icon} />
            </a>
          </div>
        )}
      </main>

      <nav className={styles.controls} aria-label="Slides">
        <button
          type="button"
          className={styles.step}
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label="Previous slide"
        >
          <ArrowLeft aria-hidden className={styles.icon} />
        </button>

        <ol className={styles.rail}>
          {SLIDE_IDS.map((id, i) => {
            const s = DECK_SLIDES[i - 1];
            const name = s?.name ?? (i === 0 ? "Welcome" : "Nothing invented");
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.stop}
                  style={{ "--stop": s?.color ?? "var(--paper)" } as React.CSSProperties}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`${name}, slide ${i + 1}`}
                  title={name}
                  onClick={() => go(i)}
                >
                  {s ? i : ""}
                </button>
              </li>
            );
          })}
        </ol>

        <button
          type="button"
          className={styles.step}
          onClick={() => go(index + 1)}
          disabled={index === LAST}
          aria-label="Next slide"
        >
          <ArrowRight aria-hidden className={styles.icon} />
        </button>
      </nav>
    </div>
  );
}
