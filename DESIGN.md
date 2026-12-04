---
name: Lay Me On
description: A guide map for the job search, drawn in sun-faded early-80s world's-fair signage.
colors:
  sky: "#0F1626"
  sky-deep: "#0A101C"
  plaza: "#16203A"
  line: "#2A3654"
  mist: "#AAA295"
  paper: "#ECE2D0"
  paper-2: "#E0D4BD"
  paper-line: "#D3C6AE"
  ink: "#1A1420"
  ink-2: "#5C554C"
  amber: "#DE9E2E"
  amber-hover: "#EBB14D"
  rust: "#A8473A"
  sage: "#6F9A6A"
  cyan: "#5B98A6"
  rust-ink: "#8F3D22"
  sage-ink: "#3F6A3C"
  cyan-ink: "#2C6370"
  error-on-sky: "#EDA58F"
typography:
  display-xl:
    fontFamily: "Michroma, sans-serif"
    fontSize: "clamp(2.25rem, 1rem + 5vw, 5.5rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  display:
    fontFamily: "Michroma, sans-serif"
    fontSize: "clamp(1.875rem, 1rem + 2.4vw, 3.25rem)"
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Michroma, sans-serif"
    fontSize: "clamp(1.625rem, 1rem + 2vw, 2.5rem)"
    fontWeight: 400
    lineHeight: 1.15
  statement:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 1rem + 1.6vw, 2.25rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
    fontVariation: "'wdth' 112"
  title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
  lede:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.0625rem, 0.95rem + 0.4vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  signage:
    fontFamily: "Michroma, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.06em"
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  sm: "4px"
  inset: "10px"
  tile: "12px"
  card: "16px"
  panel: "20px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 4vw, 48px)"
  max: "1280px"
  xs: "6px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "36px"
  section: "clamp(72px, 10vw, 136px)"
  sidebar-row: "96px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.amber-hover}"
    textColor: "{colors.ink}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-ink-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-ink-outline-hover:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
  booth-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "6px"
    height: "60px"
  nav-link:
    textColor: "{colors.mist}"
    typography: "{typography.body}"
  nav-link-hover:
    textColor: "{colors.paper}"
  map-sign:
    backgroundColor: "{colors.sky-deep}"
    textColor: "{colors.paper}"
    typography: "{typography.signage}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
  stop-sign:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    typography: "{typography.signage}"
    rounded: "{rounded.tile}"
    padding: "10px 16px"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "clamp(20px, 3vw, 32px)"
  tile:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "14px 16px"
  chip:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  evidence:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inset}"
    padding: "10px 14px"
  sidebar-stop:
    backgroundColor: "{colors.sky}"
    textColor: "{colors.mist}"
    rounded: "{rounded.pill}"
    size: "40px"
  sidebar-stop-active-jobs:
    backgroundColor: "{colors.rust}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    size: "44px"
  sidebar-stop-active-documents:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  sidebar-stop-active-career-story:
    backgroundColor: "{colors.cyan}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  sidebar-capsule:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    width: "14px"
    height: "30px"
---

# Design System: Lay Me On

<!-- impeccable:design-map -->
Name: Lay Me On
Colors: primary: amber #DE9E2E; secondary: rust #A8473A; neutral: sky #0F1626; primary: amber-hover #EBB14D; secondary: sage #6F9A6A; secondary: cyan #5B98A6; secondary: rust-ink #8F3D22 (+12 more in the sidecar)
Fonts: Michroma (display-xl, display, headline, signage); Archivo (statement, title, lede, body, label)
Spacing: gutter clamp(16px, 4vw, 48px), max 1280px, xs 6px, sm 8px, md 16px, lg 24px, xl 36px, section clamp(72px, 10vw, 136px)
Radius: sm 4px, inset 10px, tile 12px, card 16px, panel 20px, pill 999px
North Star: "The Guide Map"
Rules:
- The One Ticket Rule. Amber is the single action color: at most one amber button in a view, and amber never fills a large area.
- The Four Lines Rule. Rust, amber, sage and cyan appear together, in that order, flush with no gap (7px each on the page), or one at a time as a state color.
- The Faded Rule. No color brighter or more saturated than the line tones.
- The Sign Painter Rule. Michroma is for headings and signs only, always weight 400, never for sentences people have to read.
- The Stretch, Don't Shrink Rule. Emphasis in Archivo comes from weight 700 and the width axis (108–112%), not from extra sizes or colors.
- The Paper on Night Rule. Only parchment on navy gets a shadow.
- The Plain App Rule. Grain, contours and the four-line ribbon stay on marketing surfaces; the sidebar's transit line is the app's one piece of signature wayfinding.
Elevation:
- Booth drop: 0 18px 40px -20px rgb(0 0 0 / 0.6)
- Panel drop: 0 28px 56px -28px rgb(0 0 0 / 0.65)
- Capsule drop: 0 4px 8px -2px rgb(0 0 0 / 0.6), under the sidebar line's capsule only
Don't:
- Don't use neon glow, chrome, synthwave grids, sunsets or primary-strength color.
- Don't add colors brighter or more saturated than the line tones, or bring back the original high-contrast palette.
- Don't blend the line colors into a gradient or reorder them.
- Don't set body text, long labels or form fields in Michroma.
- Don't stack shadows or put shadows on parchment-on-parchment; use a Parchment Rule border.
- Don't use rust for text on navy; it fails contrast.
- Don't invent logos, testimonials, customer names or usage numbers to decorate a surface.
Map: src/app/globals.css
Map: src/components/status-colors.ts
Map: src/components/rating-dot.tsx
Map: src/lib/jobs/statuses.ts
Map: public/marketing/topo-hill.svg
Map: public/marketing/topo-survey.svg
Map: src/components/marketing/ride.tsx
Map: public/marketing/title_logo.svg
Map: src/components/layout/icon-sidebar.tsx
Map: src/lib/sidebar-line
Full: .impeccable/design-full.md (read a section when you need its detail)
