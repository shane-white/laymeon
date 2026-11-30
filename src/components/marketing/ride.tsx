"use client";

/*
 * The four lines that run through the page, drawn in one SVG over it:
 *
 * Brand line: enters from the left edge of the page into the logo and leaves
 *   it on the right. Where the hero sits beside the guide map (wide screens),
 *   it runs along the nav and drops into the top of the Career Story dome,
 *   jogging down and across first if the nav links are in the way. On narrow
 *   screens the map sits below the copy, so the line ends just past the logo
 *   with round caps.
 * Ride: the scroll capsule waits inside the dome door and slides out as the
 *   page scrolls, down and left along the top of the tour, then down its rail.
 *
 * Each track is a centre path with right-angle turns sampled every few px; the
 * four lines are offsets of it, as wide as their pitch so they sit flush. The
 * capsule's place comes from a "virtual y" (y plus a share of horizontal
 * travel) that only increases along the path, so the left run takes some
 * scroll and the capsule ends at mid-screen.
 */

import { useEffect, useRef, useState } from "react";
import { DOME, DOOR, VIEW } from "./guide-map";
import { LOGO_BAND } from "./wordmark";
import styles from "./landing.module.css";

/** Rust, amber, sage, cyan: the logo's order from the top. */
const COLORS = ["var(--rust)", "var(--amber)", "var(--sage)", "var(--cyan)"];
/** Line width and spacing on the ride, in px. Lines are flush: no gap. */
const PITCH = 7;
const RADIUS = 52;
const STEP = 3;
const EMERGE_PX = 420;
const RUN_SHARE = 0.2;
/** The hero stacks the map under the copy at this width (see .hero). */
const STACKED = "(max-width: 900px)";
/** How far the brand line runs past the logo when it can't reach the dome. */
const STUB_PX = 14;

type Pt = { x: number; y: number };
type Sample = Pt & { a: number; v: number };
type Brand = {
  lines: string[];
  width: number;
  /** Round caps when the line ends past the logo; butt where it meets the logo or a page edge. */
  cap: "round" | "butt";
  /** The dome silhouette in page coordinates, to tuck the line behind it. */
  dome: { d: string; transform: string } | null;
};
type Geo = { w: number; h: number; clipY: number; lines: string[]; brand: Brand | null };

/** Samples a path drawn with straight runs and arcs. */
function sample(svg: SVGSVGElement, d: string) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  svg.appendChild(path);
  const total = path.getTotalLength();
  const pts: (Pt & { a: number })[] = [];
  for (let l = 0; l <= total; l += STEP) {
    const p = path.getPointAtLength(l);
    const q = path.getPointAtLength(Math.min(total, l + 1));
    const o = path.getPointAtLength(Math.max(0, l - 1));
    pts.push({ x: p.x, y: p.y, a: Math.atan2(q.y - o.y, q.x - o.x) });
  }
  const last = path.getPointAtLength(total);
  const prev = path.getPointAtLength(Math.max(0, total - 1));
  pts.push({ x: last.x, y: last.y, a: Math.atan2(last.y - prev.y, last.x - prev.x) });
  path.remove();
  return pts;
}

/**
 * The four lines as offsets of a sampled centre path. Line 0 is on the left of
 * the direction of travel: on top going east, on the right going down.
 */
function offsets(pts: (Pt & { a: number })[], pitch: number) {
  return COLORS.map((_, i) => {
    const off = pitch * (1.5 - i);
    return (
      "M" +
      pts
        .map((s) => {
          const nx = Math.sin(s.a);
          const ny = -Math.cos(s.a);
          return `${(s.x + nx * off).toFixed(1)},${(s.y + ny * off).toFixed(1)}`;
        })
        .join("L")
    );
  });
}

export function Ride() {
  const svgRef = useRef<SVGSVGElement>(null);
  const carRef = useRef<SVGGElement>(null);
  const bodyRef = useRef<SVGRectElement>(null);
  const windowRef = useRef<SVGRectElement>(null);
  const samples = useRef<Sample[]>([]);
  const info = useRef({ startV: 0, runV: 0 });
  const [geo, setGeo] = useState<Geo | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const page = svg?.closest<HTMLElement>("[data-landing-page]");
    if (!svg || !page) return;

    const measure = () => {
      const map = page.querySelector("[data-landing-map] svg");
      const rail = page.querySelector("[data-tour-rail]");
      const tour = page.querySelector("[data-tour]");
      const logo = page.querySelector("[data-nav-logo]");
      const links = page.querySelector("[data-nav-links]");
      if (!map || !rail || !tour || !logo || !links) return;

      const base = page.getBoundingClientRect();
      const m = map.getBoundingClientRect();
      const r = rail.getBoundingClientRect();
      const t = tour.getBoundingClientRect();
      const scale = m.width / VIEW.w;
      const toPage = (vx: number, vy: number) => ({
        x: m.left - base.left + (vx - VIEW.x) * scale,
        y: m.top - base.top + (vy - VIEW.y) * scale,
      });

      // Ride: out of the dome door, left along the top of the tour, down the rail.
      const door = toPage(DOOR.x, DOOR.y);
      const x0 = door.x;
      const y0 = door.y - 50;
      const rx = r.left - base.left + r.width / 2;
      const yT = Math.max(t.top - base.top + PITCH * 2, door.y + RADIUS + 20);
      const end = t.bottom - base.top - 40;
      const R = RADIUS;
      const ride = sample(
        svg,
        [
          `M${x0},${y0}`,
          `L${x0},${yT - R}`,
          `A${R},${R} 0 0 1 ${x0 - R},${yT}`,
          `L${rx + R},${yT}`,
          `A${R},${R} 0 0 0 ${rx},${yT + R}`,
          `L${rx},${end}`,
        ].join(" "),
      );
      let run = 0;
      samples.current = ride.map((s, i) => {
        if (i > 0) run += Math.abs(s.x - ride[i - 1].x);
        return { ...s, v: s.y + run * RUN_SHARE };
      });
      info.current = { startV: door.y - 40, runV: run * RUN_SHARE };

      // Brand line: the logo's band is LOGO_BAND of its height, four flush lines.
      const lg = logo.getBoundingClientRect();
      const ln = links.getBoundingClientRect();
      const lineW = (lg.height * (LOGO_BAND.bottom - LOGO_BAND.top)) / 4;
      const by = lg.top - base.top + lg.height * ((LOGO_BAND.top + LOGO_BAND.bottom) / 2);
      const logoL = lg.left - base.left;
      const logoR = lg.right - base.left;
      const half = lineW * 2;
      // The left run is its own path, so its butt ends meet the page edge and the logo cleanly.
      const left = offsets(sample(svg, `M0,${by} L${logoL + 0.5},${by}`), lineW);
      let right: string[];
      let dome: Brand["dome"] = null;
      let cap: Brand["cap"] = "butt";

      if (window.matchMedia(STACKED).matches) {
        right = offsets(sample(svg, `M${logoR - 0.5},${by} L${logoR + STUB_PX},${by}`), lineW);
        cap = "round";
      } else {
        const BR = half + lineW * 2;
        const domeX = toPage(DOME.x, 0).x;
        const domeIn = toPage(0, (DOME.top + DOME.shoulder) / 2).y;
        // Drop before the nav links if the dome is behind them, then jog across above the map.
        const clearX = ln.left - base.left - 24 - half - BR;
        const parts = [`M${logoR - 0.5},${by}`];
        if (domeX + half > ln.left - base.left - 24) {
          const dropX = Math.min(clearX, domeX - 2 * BR);
          const jogY = Math.max(by + 2 * BR, m.top - base.top + 8);
          parts.push(
            `L${dropX - BR},${by}`,
            `A${BR},${BR} 0 0 1 ${dropX},${by + BR}`,
            `L${dropX},${jogY - BR}`,
            `A${BR},${BR} 0 0 0 ${dropX + BR},${jogY}`,
            `L${domeX - BR},${jogY}`,
            `A${BR},${BR} 0 0 1 ${domeX},${jogY + BR}`,
          );
        } else {
          parts.push(`L${domeX - BR},${by}`, `A${BR},${BR} 0 0 1 ${domeX},${by + BR}`);
        }
        parts.push(`L${domeX},${domeIn}`);
        right = offsets(sample(svg, parts.join(" ")), lineW);
        const o = toPage(0, 0);
        dome = {
          d: DOME.outline,
          transform: `translate(${o.x} ${o.y}) scale(${scale})`,
        };
      }

      setGeo({
        w: base.width,
        h: base.height,
        clipY: door.y,
        // Same order as the brand line coming into the top of the dome, so it reads as one line through it.
        lines: offsets(ride, PITCH),
        brand: {
          lines: left.map((d, i) => `${d} ${right[i]}`),
          width: lineW,
          cap,
          dome,
        },
      });
      requestAnimationFrame(place);
    };

    const place = () => {
      const pts = samples.current;
      const car = carRef.current;
      if (!pts.length || !car) return;
      const { startV, runV } = info.current;
      const narrow = window.innerWidth <= 560;
      const w = narrow ? 30 : 36;
      const h = narrow ? 50 : 60;

      const s = window.scrollY;
      const vh = window.innerHeight;
      const k = Math.min(1, s / EMERGE_PX);
      const finalV = vh * 0.5 + runV;
      const target = s + startV + (finalV - startV) * k;

      let lo = 0;
      let hi = pts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (pts[mid].v < target) lo = mid + 1;
        else hi = mid;
      }
      const p = pts[lo];
      const deg = (p.a * 180) / Math.PI - 90;
      car.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)})`);

      const body = bodyRef.current!;
      body.setAttribute("x", `${-w / 2}`);
      body.setAttribute("y", `${-h / 2}`);
      body.setAttribute("width", `${w}`);
      body.setAttribute("height", `${h}`);
      body.setAttribute("rx", `${w / 2}`);
      const win = windowRef.current!;
      const ww = w * 0.44;
      const wh = h * 0.34;
      win.setAttribute("x", `${-ww / 2}`);
      win.setAttribute("y", `${h / 2 - h * 0.2 - wh}`);
      win.setAttribute("width", `${ww}`);
      win.setAttribute("height", `${wh}`);
      win.setAttribute("rx", `${Math.min(7, ww / 2)}`);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(page);
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <svg ref={svgRef} className={styles.ride} width={geo?.w ?? 0} height={geo?.h ?? 0} aria-hidden>
      {geo && (
        <>
          <defs>
            <clipPath id="ride-out">
              <rect x={0} y={geo.clipY} width={geo.w} height={geo.h} />
            </clipPath>
            {geo.brand?.dome && (
              <mask id="behind-dome" maskUnits="userSpaceOnUse" x={0} y={0} width={geo.w} height={geo.h}>
                <rect width={geo.w} height={geo.h} fill="#fff" />
                <path d={geo.brand.dome.d} transform={geo.brand.dome.transform} fill="#000" />
              </mask>
            )}
          </defs>
          {geo.brand && (
            <g
              fill="none"
              strokeWidth={geo.brand.width}
              strokeLinecap={geo.brand.cap}
              strokeLinejoin="round"
              mask={geo.brand.dome ? "url(#behind-dome)" : undefined}
            >
              {geo.brand.lines.map((d, i) => (
                <path key={COLORS[i]} d={d} stroke={COLORS[i]} />
              ))}
            </g>
          )}
          <g clipPath="url(#ride-out)">
            <g fill="none" strokeWidth={PITCH} strokeLinejoin="round">
              {geo.lines.map((d, i) => (
                <path key={COLORS[i]} d={d} stroke={COLORS[i]} />
              ))}
            </g>
          </g>
          <g clipPath="url(#ride-out)">
            <g ref={carRef}>
              <g style={{ filter: "drop-shadow(0 8px 10px rgb(0 0 0 / 0.5))" }}>
                <rect ref={bodyRef} fill="var(--paper)" />
                <rect ref={windowRef} fill="var(--sky)" />
              </g>
            </g>
          </g>
        </>
      )}
    </svg>
  );
}
