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

## Overview

**Creative North Star: "The Guide Map"**

A job search is a route with several stops in flight at once, and Lay Me On is the map of it: signs that say where you are, stops that say what happens there, and one line that connects everything back to the user's own story. The system is drawn in the language of an early-80s world's fair after sunset: a blue-black navy sky, parchment signage, an amber ticket-booth button and a four-line ribbon in sun-faded rust, amber, sage and weathered cyan. Dusty, worn retro-futurism, closer to a weathered park map than to a neon arcade.

Two densities share one vocabulary. The marketing site (Persuade) shows the whole map: the ribbon runs across the page, contours rise into a hill under the guide map, print grain sits on every surface and the monorail car rides the line with scroll. The app (Operate) keeps only the wayfinding: the same palette, the same two typefaces, the same pill buttons, round stop markers and parchment cards, with no ribbon, grain or contours. Its one signature piece is the sidebar line: Jobs, Documents and Career Story are stops on a short transit line, and the monorail capsule runs between them. In the app the map recedes and the Jobs, Documents and Suggestions lead.

The owner rejected the original saturated palette as too high-contrast and garish, and the system refuses neon glow, chrome, synthwave grids, sunsets and primary-strength color.

**Key Characteristics:**
- Navy ground, parchment panels, ink on parchment, one amber action.
- The four line colors always travel together as the brand ribbon, flush with no gap.
- Michroma for headlines and signs; Archivo for everything people read.
- Round and pill-shaped forms: stop markers, signs, buttons, chips.
- Flat, toned surfaces; depth comes from parchment against navy, not from stacked shadows.
- Sample content is always labeled as a sample.

To capture screens for review, `impeccable shot` covers public pages only (it can't sign in); use the `browse-app` skill for signed-in screens.

## Colors

A low-chroma dusk palette: one cool dark, one warm light, and four sun-faded line colors that never shout.

### Primary
- **Ticket Amber** (amber): The one action color. The ticket-booth button, Get started, the focus ring, text selection. On navy it carries ink text. One amber button per view; everything else steps down to ink or outline.

### Secondary (the line colors)
- **Faded Rust** (rust), **Ticket Amber** (amber), **Dry Sage** (sage), **Weathered Cyan** (cyan): The four lines of the brand ribbon, in that order from top to bottom. They also identify the five pavilions and the stops of the tour (each stop carries one as its `--stop` color). Outside the ribbon, a single line color can mark one category or state, never decorate.
- **Ink tones** (rust-ink, sage-ink, cyan-ink): The line colors darkened to pass as text on parchment. Sage-ink means strong fit, rust-ink means partial, cyan-ink marks something the user edited.

### Neutral
- **Dusk Sky** (sky): The ground of the marketing site and the app's dark theme.
- **Deep Sky** (sky-deep): Behind map signs and in scrollbar tracks; one step darker than the ground.
- **Plaza Navy** (plaza): Raised surfaces on navy (cards, popovers in the app's dark theme).
- **Rail Navy** (line): Hairline borders and dividers on navy.
- **Mist** (mist): Secondary text on navy: ledes, nav links, hints, the footer.
- **Parchment** (paper): Text on navy; the ground of panels, demo cards and the light passage; the app's light theme.
- **Worn Parchment** (paper-2): Recessed areas on parchment: chips, evidence quotes, the "before" side of a Suggestion, hover fills.
- **Parchment Rule** (paper-line): Borders and dividers on parchment.
- **Ink** (ink): Text and solid buttons on parchment.
- **Faded Ink** (ink-2): Secondary text, metadata and placeholders on parchment.
- **Error on Sky** (error-on-sky): Error text on navy, where rust would fail contrast.

### App themes

The app maps the palette onto its existing shadcn tokens (`src/app/globals.css`):

| Token | Dark (default) | Light |
|---|---|---|
| background | sky | paper |
| card, popover | plaza | paper, bordered paper-line |
| foreground | paper | ink |
| muted, secondary, accent | line | paper-2 |
| muted-foreground | mist | ink-2 |
| border, input | line | paper-line |
| primary / primary-foreground | amber / ink | ink / paper |
| ring | amber | amber |
| destructive (text) | error-on-sky | rust-ink |
| destructive button / badge | outlined: error-on-sky border and text, faint tint | outlined: rust-ink border and text, faint tint |
| sidebar / sidebar-accent / sidebar-border | sky / plaza / line | sky / plaza / line |

Status and rating colors follow the Match Report: on parchment use sage-ink (strong), rust-ink (partial) and ink-2 (missing); on navy use sage (strong), amber (partial) and mist (missing). Information uses cyan-ink on parchment and cyan on navy; highlights and warnings get a faint amber fill and keep the foreground text color. Absence is not a problem: something that simply isn't there (Missing, Not found, Weak match) stays neutral in ink-2 or mist, and only a problem the user should act on (Fix this, a failed check) takes rust-ink on parchment or Error on Sky on navy. Pair every color with a symbol and a word; the symbol sits before the word in the label's color and is hidden from screen readers, since the word carries the meaning. The shared classes live in `src/components/status-colors.ts`.

The destructive button and badge are outlined in both themes, never filled, so they never compete with the one amber action: a `--destructive` border (2px on the button) and `--destructive` text over a faint destructive tint (the button stays transparent until hover).

- **Match Report ratings** use one rating dot (`src/components/rating-dot.tsx`, also on the landing page): a 12px circle with a 2.5px rim, fuller for a better fit. Filled with an outer ring for Perfect match; filled for Strong, Strong match and Found; left half filled for Partial, Partial match and Similar wording; an empty ring for Missing, Weak match and Not found.
- **Resume review results** use circled icons by tone, not the dot, because an empty dot reads as absent and these are problems to act on: CircleCheck for Good and Ready to send, CircleArrowUp for Could improve and A few fixes, CircleAlert for Fix this and Needs work, and Info for Information.
- **Screeners and notes** use plain line icons, never the dot: Check for Shown, X for Not shown and Screener not shown, and AlertTriangle for a warning such as "not on your resume" or an out-of-date report.

Job statuses have their own mapping (`src/lib/jobs/statuses.ts`), separate from the rating tones, walking the line colors from cool to warm as a job moves along: Interested takes cyan (cyan-ink on parchment), Applied takes sage (sage-ink), Interviewing takes amber (rust-ink text on parchment, amber on navy), and Closed steps back to neutral (ink-2 or mist on the muted fill). Each sits on a faint fill of its own color and always shows its label after an icon for what happened, never the rating dot: Bookmark for Interested, Send for Applied, MessagesSquare for Interviewing and Archive for Closed. The icon sits before the label in the status badge and the status select, and in its status color in the status filter menu.

### Named Rules

**The One Ticket Rule.** Amber is the single action color: at most one amber button in a view, and amber never fills a large area. Active filters and sorts, selected items, drop zones and progress bars step down to the muted fill, mist or the foreground color instead.

**The Four Lines Rule.** Rust, amber, sage and cyan appear together, in that order, flush with no gap (7px each on the page), or one at a time as a state color. Never as a gradient, never in a different order, never at full saturation.

**The Faded Rule.** No color brighter or more saturated than the line tones. If a new color glows, it doesn't belong.

## Typography

**Display Font:** Michroma (with sans-serif)
**Body Font:** Archivo, variable width axis (with system-ui, sans-serif)

**Character:** Michroma is a wide, squared Eurostile-lineage face: the lettering on a pavilion sign. Archivo is a sturdy grotesque whose width axis lets bold statements stretch (112%) to echo Michroma without turning paragraphs into signage.

### Hierarchy
- **Display XL** (Michroma 400, clamp(2.25rem → 5.5rem), 1.05): One per page at most; the "Nothing invented." promise.
- **Display** (Michroma 400, clamp(1.875rem → 3.25rem), 1.14): The hero headline, balanced wrap.
- **Headline** (Michroma 400, clamp(1.625rem → 2.5rem), 1.15; the closing headline reaches 3rem): Section titles. In the app, page titles at the low end of this range.
- **Statement** (Archivo 700 at width 112%, clamp(1.5rem → 2.25rem), 1.15): The one-line claim at each tour stop and on the promise lede. The bold, wide Archivo is how body copy gets loud.
- **Title** (Archivo 700, 1.0625–1.125rem): Card titles: the job, the role, the deck name.
- **Lede** (Archivo 400, clamp(1.0625rem → 1.25rem), 1.6): Introductory paragraphs in mist, 44–46ch.
- **Body** (Archivo 400, 1rem, 1.55): Everything people read. Keep paragraphs under about 52ch on marketing surfaces.
- **Signage** (Michroma 400, 0.6875–0.875rem, 0.06em, uppercase): Map signs and stop signs; in the app, at most section labels and step names.
- **Label** (Archivo 600–700, 0.75rem, 0.04em, uppercase): Sample tags and the Original / Suggested labels.

### Named Rules

**The Sign Painter Rule.** Michroma is for headings and signs only, always weight 400, never for sentences people have to read. If it runs past one line of small text, set it in Archivo.

**The Stretch, Don't Shrink Rule.** Emphasis in Archivo comes from weight 700 and the width axis (108–112%), not from extra sizes or colors.

## Layout

Content sits in a centered column (max 1280px) with a fluid side gutter (clamp(16px, 4vw, 48px)); at phone width the gutter is 16px and nothing scrolls sideways. Two-column passages split 5/12 to 7/12 (hero copy and guide map, promise lede and rules) or 5/11 to 6/11 (tour stop copy and demo), and collapse to one column at 900px, 860px and 760px respectively.

The tour reserves a 28px rail on the left where the ribbon comes down, with a fluid gap (clamp(24px, 5vw, 72px)) before the content; stop markers sit centered on that rail. Sections breathe with large fluid padding (clamp(72px, 10vw, 136px)); tour stops use clamp(56px, 9vw, 112px). Within components the rhythm is tight and uneven by design (6, 8, 10, 12, 14, 16, 18, 24px), so keep component spacing close to these values rather than inventing a new scale.

Breakpoints in use: 480px (booth field stacks), 560px (compact nav, smaller signs and markers), 760px, 860px and 900px (column collapses).

## Elevation & Depth

Depth is tonal: parchment panels lift off the navy because they are light on dark, and recessed areas on parchment step down to Worn Parchment. Shadows exist only under parchment that floats on navy, as one long, soft drop, never as a stack. On parchment-on-parchment, use a Parchment Rule border instead of a shadow.

### Shadow Vocabulary
- **Booth drop** (`box-shadow: 0 18px 40px -20px rgb(0 0 0 / 0.6)`): Under the ticket-booth field on navy.
- **Panel drop** (`box-shadow: 0 28px 56px -28px rgb(0 0 0 / 0.65)`): Under demo panels and other parchment cards on navy.
- **Capsule drop** (`box-shadow: 0 4px 8px -2px rgb(0 0 0 / 0.6)`): Under the sidebar line's capsule only. The Booth drop's -20px spread is wider than the 14px pill, so on the capsule it would leave no shadow at all.

Texture is part of depth on marketing surfaces only: a fine print grain (an inline SVG noise, paper specks on navy, ink specks on parchment), topographic contours that peak in a hill under the hero guide map (`public/marketing/topo-hill.svg`) and relax into an even survey tile down the page (`public/marketing/topo-survey.svg`).

### Named Rules

**The Paper on Night Rule.** Only parchment on navy gets a shadow. Nothing on parchment casts one.

**The Plain App Rule.** Grain, contours and the four-line ribbon stay on marketing surfaces. The sidebar's transit line is the app's one piece of signature wayfinding; the rest of the app is flat.

## Shapes

Everything a hand would touch is round: buttons, the booth field, chips, map signs and decisions are full pills (999px); stop markers and rating dots are circles. Containers soften by size: demo panels 20px, practice cards 16px, tiles, stop signs and list rows 12px, inset quotes 10px. Small focus targets (nav links, the brand link) get 4–6px so their focus ring hugs them.

Borders are drawn, not hairline-faint: 1.5px for rules and tiles, 2px for outlined buttons, stop signs and the Suggested box, 4px for stop-marker rims. The sidebar line is the exception: its smaller markers take a 2px rim and its active fills a 3px rim. Lines are thick and flush, as on a transit map. The isometric guide map uses flat-toned prisms, domes and towers with three tones per form (top, left, right) and no outlines.

## Components

### Buttons
Tactile and plain, like a ticket counter.
- **Shape:** Full pill (999px).
- **Primary (Ticket Amber):** Amber fill, ink text, Archivo 700; 48px tall with 22px sides in the booth, 10px × 18px in the nav. Hover lightens to Amber Hover, the trailing arrow nudges 3px right, press drops 1px. Transitions run 160ms on the ease-out curve (cubic-bezier(0.16, 1, 0.3, 1)).
- **Ink (primary on parchment):** Ink fill, parchment text, 8px × 16px, 2px ink border. Used where amber would sit on parchment.
- **Ink outline:** Transparent with a 2px ink border; hover fills Worn Parchment; pressed state (`aria-pressed`) fills ink.
- **Focus:** A 3px amber outline at 3px offset on every interactive element.

### Chips
- **Style:** Worn Parchment fill, ink text, Archivo 500 at 0.875rem, 4px × 12px pill. Used for skills and tags on parchment.
- **Sample tag:** Transparent with a 1.5px Faded Ink border and an uppercase label; sits top right in every panel showing sample content.

### Cards / Containers
- **Corner Style:** 20px for panels, 12px for tiles inside them.
- **Background:** Parchment on navy; tiles inside a panel stay parchment with a 1.5px Parchment Rule border.
- **Shadow Strategy:** Panel drop on navy only (see Elevation & Depth).
- **Internal Padding:** clamp(20px, 3vw, 32px) for panels, 14px × 16px for tiles.

### Inputs / Fields
- **Ticket booth:** A parchment pill holding a borderless input (48px tall, ink text, Faded Ink placeholder) and the amber button, with 6px of parchment around both. The whole pill takes the 3px amber focus ring. Below 480px it stacks into a 24px-radius block with a full-width button.
- **Hints and errors:** 0.875rem under the field, mist for hints, Error on Sky for errors.
- **App fields:** Keep the shadcn input structure; take border, ring and text colors from the App themes table.

### Navigation
- **Marketing:** A signage strip: the title logo (56px tall, 32px under 560px) on the left; mist links (Archivo 500, 0.9375rem) that brighten to parchment on hover; the amber Get started pill last. Under 560px "How it works" drops out.
- **App:** The icon sidebar is the Sidebar line (below). It takes the dark-theme surfaces in both themes (sky ground, mist for idle icons and labels) through the `--sidebar-*` tokens, with amber reserved for the focus ring and the single primary action. The logo sits at the top with square corners, and Log out sits at the bottom, off the line.

### Map Sign and Stop Sign (signature)
The wayfinding plates. A **map sign** is a Deep Sky pill with a 1.5px parchment border at 35% opacity, a colored 8px dot and an uppercase Michroma label (0.6875rem); it sits above the line it names. A **stop sign** is a 12px-radius plate with a 2px border in the stop's line color, a 10px dot and an uppercase Michroma label (0.875rem).

### Stop Marker (signature)
A 44px circle (36px under 560px) with a 4px parchment rim on the navy, holding the stop number in Michroma. When its stop is active it fills with the stop's line color, takes ink text and scales to 1.12 over 400ms.

### The Ribbon (signature, marketing only)
Four flush 7px lines (rust, amber, sage, cyan) that enter from the page edge into the title logo, run along the nav, pass through the Career Story dome and come down the tour rail, with a monorail capsule that rides the line with scroll. Drawn once as an SVG over the whole page (`src/components/marketing/ride.tsx`). The title logo (`public/marketing/title_logo.svg`, with `title_logo_dark_text.svg` for light grounds) carries the same four lines stepping around the name. Under reduced motion every transition collapses to 1ms.

### Sidebar line (signature, app)
The app's one piece of signature wayfinding: the icon sidebar drawn as a short transit line, in the same world as the marketing ribbon and its monorail car.
- **Stops:** Jobs (rust), Documents (sage) and Career Story (cyan), in that order, on an 80px sidebar, 96px apart center to center. Each stop is a round marker with its icon inside and its name underneath. The spacing leaves 34px of open line between one stop's label and the next stop's fill, so the 30px capsule shows whole as it passes. A page is on a stop when its path starts with that stop's path; every other page has no active stop.
- **Marker:** A 40px opaque Dusk Sky circle with a 2px parchment rim at 30% opacity. Idle icons are mist.
- **Active fill:** A 44px disc in the stop's line color with a 3px parchment rim. The icon on it is parchment on rust and ink on sage and cyan, for contrast. Rust alone is under 3:1 against navy, so the parchment rim carries the edge.
- **Label:** Archivo at 11px, mist at rest, parchment and 700 when active, on a navy backing so the line breaks cleanly around it.
- **Line:** 2px parchment at 20% opacity, from the first stop's center to the last.
- **Capsule:** The landing page's monorail car: a 14×30px parchment pill with a 6×13px window in the destination stop's color, under the Capsule drop (`0 4px 8px -2px rgb(0 0 0 / 0.6)`): the Booth drop's -20px spread would erase the shadow on a pill this narrow.
- **Layering, back to front:** the line, the capsule, the marker discs, the active fills, then icons and labels. The discs are opaque, so the capsule shows only on the line between stops, passes behind any stop on the way and sits hidden under the active stop at rest.
- **Trip:** The active stop changes on click, not when the next page has loaded. The old fill and icon color fade out over 160ms (ease-in), the capsule travels for 220ms + 200ms per row between the stops on cubic-bezier(0.65, 0, 0.35, 1), and the new fill and icon color fade in over 160ms (ease-out) starting 120ms before the capsule arrives (one row: 420ms trip, fill from 300ms; two rows: 620ms trip, fill from 500ms).
- **No trip:** On first paint the active stop is already settled. With reduced motion nothing transitions: the fill and icon color switch instantly and the capsule jumps. Arriving at a stop from a page with no stop, the new fill simply appears.
- **No-stop state:** On a page that isn't one of the three sections (How we review, a missing page), no stop is active: the fill fades out and the capsule stays hidden under the stop it last served.
- **Accessibility:** Links are named by their visible labels, and the active one has `aria-current="page"`. The line, markers, fills and capsule are decorative and hidden from assistive tech. The focus ring is the 3px amber ring, outside the link. Amber never appears on the line itself.

### Evidence and Suggestion
Evidence is a Worn Parchment inset (10px radius) quoting the user's Document word for word, with its source cited below in Faded Ink 600. A Suggestion shows the original line in Worn Parchment and Faded Ink beside the suggested line in a 2px Weathered Cyan box, each labeled in uppercase, followed by Accept, Edit and Reject as ink pill buttons.

## Do's and Don'ts

### Do:
- **Do** keep amber to one action per view, with ink text on it.
- **Do** run the four line colors together, in order (rust, amber, sage, cyan), flush, 7px each on marketing pages.
- **Do** set headings and signs in Michroma 400 and everything people read in Archivo.
- **Do** put parchment panels on navy for content that needs reading, with the single soft panel drop.
- **Do** use the ink tones (sage-ink, rust-ink, cyan-ink) for colored text on parchment and pair every status color with a symbol and a word.
- **Do** label every piece of sample content as a sample.
- **Do** give every interactive element the 3px amber focus ring. The one exception: items inside a scrolling or clipped container (menu and select items, the scroll-area viewport, the review carousel) draw the ring inside at a -3px offset, because an outside ring would be clipped.
- **Do** keep the app flat and quiet: palette, type and shapes only, no ribbon, grain or contours. The sidebar line is the one signature piece.

### Don't:
- **Don't** use neon glow, chrome, synthwave grids, sunsets or primary-strength color.
- **Don't** add colors brighter or more saturated than the line tones, or bring back the original high-contrast palette.
- **Don't** blend the line colors into a gradient or reorder them.
- **Don't** set body text, long labels or form fields in Michroma.
- **Don't** stack shadows or put shadows on parchment-on-parchment; use a Parchment Rule border.
- **Don't** use rust for text on navy; it fails contrast. Use Error on Sky or amber.
- **Don't** invent logos, testimonials, customer names or usage numbers to decorate a surface.
