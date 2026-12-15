# `/`: landing page

Implemented in `src/routes/[[locale=locale]]/+page.svelte`; header and footer in the
sibling `+layout.svelte`. Also served at `/en`. Copy lives in `src/lib/i18n/{nb,en}.ts`
under `home` (picker copy under `shelfMap`). Design rules:
[design-system.md](design-system.md); copy rules: [i18n.md](i18n.md).

## 1. Job of the page

`ampoteket.no` is the whole place, not just the shop. The page first **says what
Ampoteket is**: a student-run electronics workshop at Pilestredet 35 with equipment
and people. It then **gets a phone to the parts shelf in one tap**: someone
at the shelf must reach the scanner or `/p` without reading anything. The shelf comes
after the workshop.

Hard constraints:

- **No API reads before the first byte**, with one exception: whether any article is
  published, so the hero links to `/news` only when there is something to read. That
  answer is one `news.feed` read of one row, kept in the Worker's memory for a minute
  and given up after 300 ms, which hides the link until an answer arrives
  (`src/lib/server/news-presence.ts`). Nothing else is read, and the response is
  cacheable (no `no-store`, so the back/forward cache works). The shelf picker and its code load in the browser on first open. The
  homepage shows no quantities or prices.
- **Readable and navigable without JavaScript**, including the language picker.
- **First paint on bad wifi.** Keep the target below 30 KB for HTML and CSS,
  with one small webfont. Only the workshop photo has high fetch priority.
  Other photos load lazily in reserved space. Even on tall tablets, opening the
  page at the top must not start WebGL or fetch the viewer or GLBs. Upgrade each
  poster independently when scrolling or an anchor brings the model into view.
- Guests never start a staff session. The layout creates the Convex client for
  every page, but public pages start Auth and the `members.me`
  subscription only when a staff session is stored (`mayHaveSession`).
- **Payment is never described as verified. Scanning never buys.** Static copy never
  contains a payment recipient or Vipps number; checkout is the only source.
- **Facts must be sourced** from the OsloMet story linked on the page (§2.7).
  Never invent opening hours, membership rules, prices or equipment; if it is not in
  writing, say where to ask.
- **Photographs are the owner's own** (`assets/photos/`, credited to Hjalmar Karlsen).
  Do not reintroduce the OsloMet article photograph without checking its use rights.

## 2. Structure

Sections below the hero open with their `h2`. No eyebrows or section numbers.

### 2.1 Header and footer (`+layout.svelte`)

With 64rem of space, links jump to the
workshop, equipment, shelf lookup and membership sections.

The header holds the compact A sign, the cart icon (badge from `localStorage["ampoteket:cart"]`)
and a menu button. The sign reveals the full wordmark on mouse hover and keyboard
focus without moving the navigation. Touch keeps the ordinary home link. Above
40rem, Admin, catalog (storefront) and cart are icon-only header links with
tooltips; catalog and cart sit in a gapless pair. The menu holds News, Calendar, Contact, scanning and the language picker. At phone
widths, catalog and Admin move into the menu and scanning follows the placement below.
The same DOM adapts through CSS, and opening the menu does not move the header.
Without JavaScript the button is hidden and the panel is the
header's second row (`html.no-js`, set in `src/app.html`). On the homepage the
first row stays sticky and the expanded links scroll with the document. The Admin link appears only
after active staff membership is confirmed; the footer login link is always there. The
footer separates the operator and photo credits from the navigation. It links news,
help, `/privacy`, Discord and Instagram, plus catalog and cart while sales are open. On
phones (≤ 40rem) the scanner is a Scan button in the hero, then a floating button once
that scrolls under the header. The layout emits site-wide link-preview metadata; this
page adds `og:title`, `og:description` and schema.org `WebSite` and `Organization`
JSON-LD (name, logo, address, Instagram, LinkedIn) for search results.

### 2.2 Hero

The workshop at night spans the opening view. On phones, crop from the left
to frame the lit workbench and window. Keep the Ampoteket masthead behind
the chair. Both copies of the photo
must use the same crop and resource. The chair outline in `app.css` depends on
the framing of the [supplied hero edit](../assets/photos/README.md).
The lettering moves behind it on document scroll where
supported and stays still with reduced motion.

Keep the catalog and Scan on the first screen down to 320 × 568.
Let actions wrap with enlarged text.

- The catalog is the primary action. Holding it for 600 ms opens `/admin`, a staff
  shortcut that still requires sign-in. When sales close, show the maintenance
  status and hide the buying controls, including shelf lookup.
- On phones with published news, Scan and «Hva skjer» share the row below
  the catalog. The floating trigger appears only once Scan has passed fully
  under the header, including after rotation.
- «Hva skjer» links to [news](page-news.md) while an article is published (§1).
  A separate arrow jumps to the workshop on wide screens.

Keep the MazeMap logo beside PS126 at every width. On phones align the logo
and red Oslo clock with the outer edges of the social icons below. Keep the street
address and Open/Closed label available to screen readers. On wider screens
show both and pair the label with a green or red clock. Without JavaScript,
show a link to the building hours in place of the clock and status.
The status follows [OsloMet's building hours](https://student.oslomet.no/apningstider)
(Mon–Fri 06–22, weekends 08–22, holidays unmodelled). These say nothing about staffing.

### 2.3 «Verkstedet»

Group Discord, Instagram, Google Maps and LinkedIn in a centered strip just
below the hero. Phones show icons with screen-reader labels.

Introduce the room with the full bench photograph. Name The Resistance and
RoboMEK as the student operators and MEK at OsloMet as the department.
With scroll motion the photograph switches on like a CRT through a clip alone.
Keep its original grading and the document scroll timeline.

### 2.4 «Utstyr og aktiviteter»

Pair the equipment list with the printer and planned activities with the soldering
station. There are two Bambu Lab P2S printers. Keep to activities the OsloMet
story describes as planned (soldering and circuit board courses, project evenings, technical workshops);
do not present them as running, add schedules, or claim research, teaching or company
collaboration. Update the list when the courses actually run. WebP posters are the
loading state and remain without JavaScript or WebGL, with reduced motion or Data
Saver, and if the GLB fails. Viewers have fixed dimensions and localized alternative
text. Keep the models as browser-rendered 3D meshes. Touch never tilts them.
Sources and limits in [`assets/models/README.md`](../assets/models/README.md).

- **Printer** (Bambu Lab P2S, logo-free). Scrolling through the viewport turns it about
  55° counterclockwise from above (camera azimuth +30° → −25°), clamped; never a full
  spin. Hover turns its front toward the pointer (≤ 30° horizontal, 15° vertical).
  Rebuild: `blender -b --python assets/models/build-p2s.py`.
- **Soldering station.** Document scroll scrubs the paused `Soldering` clip from iron
  in holder to tip on a board pad as the stage centre moves from 110% to 35% of the
  viewport height. Clamp, reverse naturally, never autoplay or loop. After withdrawal
  the iron follows the mouse (≤ 25° / 12° around its tip), blended in so it never cuts
  through the holder. Rebuild: `blender -b --python assets/models/build-soldering-station.py`.

Holm's quote about finding parts introduces the shelf.

### 2.5 «Delehylla»

Lead with lookup and a printed label. Below them, the drawer photograph shares a
night frame with the three steps (find, pay in Vipps, register). Recovery lives in checkout
([checkout-recovery.md](checkout-recovery.md)).

Beside the lookup Card sits a printed example label with the renderer's proportions and
white background. `static/labels/home-{nb,en}.svg` are exports from
`src/lib/labels/render.ts` (`prepareLabels`, `proportionalLabelSettings(45)`, one copy,
cut guides) for the real `RES-00026` part; the QR encodes `ampoteket.no/p/RES-00026`.
Regenerate them with the same helpers when the example or print layout changes; static
SVGs keep the PDF and QR machinery off the homepage.

### 2.6 «Slå opp en del»

One Card inside «Delehylla» holds the code form and a «Finn i hylla» button that opens
the shelf picker. No scanner duplicate in the Card. Opening the picker never stretches
the page or moves code entry.

**Code lookup.** A labelled mono input (`pattern="[A-Za-z0-9][A-Za-z0-9-]{0,39}"`,
`autocapitalize="characters"`, placeholder `RES-00026`). Without JS: `GET /p?code=…`.
With JS: trim, uppercase and go to `/p/[code]` in the current language.

**Sheet.** The shared `Dialog` sheet with `shelfPickerSheet` (a content-height bottom
sheet within thumb reach on phones, a narrow right-hand panel from 48rem) and a
localized close control. The map's diagrams stay height-bounded, so a whole cabinet
fits; only a long drawer list scrolls the body; the named `shelf-picker-body` scrolls natively with
`overscroll-behavior: contain`. Keep `preventScroll={false}`, focus containment, Escape
and focus return. Mount the map on first opening and keep it while hidden, so reopening
preserves the selection and loaded contents. Without JavaScript, hide the sheet and
scanner triggers and keep the map's fallback and catalog links.

**Advancement.** Selecting a cabinet advances the sheet to the zoomed cabinet;
selecting a drawer (or retrying its contents) advances once loading settles, including
empty and error states. Scroll only the sheet body and focus the revealed heading with
`preventScroll`. Background refresh never advances. Closing cancels any pending
advancement, including responses that arrive after reopening.

**Shelf map.** The shared `ShelfMap`/`ShelfDiagram`, with nothing selected at first. A
drawer lists its public components as links to their product pages, without prices or
quantities. Use the complete topology, including unassigned drawers; never derive the
layout from catalog rows. Only a drawer whose topology has `has_products` starts a
catalog read. Empty, unavailable topology and unavailable contents are distinct states
with contextual retries. Reuse the shared map's refresh on focus, visibility and
reconnect, selection preservation and stale-response rejection.

### 2.7 Student history and voices

The storefront photograph accompanies the timeline and link to the OsloMet
story. The story dates only the opening (26 February 2026). Only that step gets
an LED date, with the full step in its accessible label.

The two student quotes from the opening have tags naming what each student
builds. Quotes are verbatim from the OsloMet story and captioned with the
speaker's year *at the opening*, so they do not go stale. Rosenkilde's caption adds
his current role («nå verkstedssjef»), given by the owner on 2026-10-05, not the story;
change it when the role changes. Weden's preamps and mixers
are plans and must read as plans. Replace or add quotes only from a written source
with the speaker's consent.

### 2.8 «Hvem kan bruke Ampoteket?»

Students (join The Resistance or RoboMEK to help run it) and volunteers. Access requires
membership; there is no visitor option. One line gives OsloMet's building hours
(card and PIN after 16), linked to the source.

From 48rem the groups and the clock line form the left column beside a Card for the
Ampoteket Discord server; phones stack them and end on the invite. The Card shows the
online count, the first 12 members (avatar and name) with the rest counted, and the invite
button. Members sort online, idle, do not disturb; each avatar carries Discord's own
status shape (dot, crescent, bar), with the status word in visually hidden text. The members
load from `GET /api/discord` when the Card is about a screen away, never before the
first byte; avatars come through `/api/discord/avatar/…`, so the browser never contacts
Discord. Each Cloudflare cache keeps successful answers fresh for a minute and records
a one-minute cooldown before refreshing, including cold-cache failures. The Cache API
is not an atomic lock across Worker isolates. Discord throttles Cloudflare's shared
egress (about half its answers are a 429 with a 0.3 s `retry_after`), so the Worker
retries up to five times within one five-second deadline, including reading the body,
then serves its last good answer for up to an hour. Failures never extend that answer's
retention. Avatar requests also have a five-second deadline through the body read.
Only with no such answer does the load fail, reading «Antall pålogget er utilgjengelig.»
with a retry, never 0.
Without JavaScript only the invite button shows. The server's widget must stay enabled
in Discord (Server Settings, Engagement, Server Widget).

## 3. Visual rules

- LED cells only for the step numbers, the opening date and the clock; never on the
  printed label or the shelf diagram, which would imply displays the cabinets lack.
- Use one example code, `RES-00026`.
- One `h1`, an `h2` per section, `h3` inside. No «staff» in user-facing copy.
- Check both languages at 320 × 568, 360 × 640, 768 and 1280, both OS preferences, and with
  JavaScript off. Also check short viewports at 320 × 256, 667 × 375 and 844 × 390,
  enlarged text, and rotation.

## 4. Acceptance

`bun scripts/home-printer-proof.ts` and `bun scripts/home-soldering-proof.ts` check the
models against the dev server. Executed checks are in [VALIDATION.md](../VALIDATION.md).
Still open:

- Lighthouse (mobile and desktop).
- Link preview in a real sharing debugger (checked only in source).
- External phone cameras opening the scheme-less label QR address.
