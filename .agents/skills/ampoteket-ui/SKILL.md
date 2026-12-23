---
name: ampoteket-ui
description: "Load before changing any page, component, style or copy in ampoteket: layout, tokens, i18n, accessibility, payment and stock display rules."
---

# Ampoteket UI

Read `docs/design-system.md` and `docs/website-guide.md` §§4-8 first, plus the `docs/page-*.md` spec for the page you touch. Read `docs/i18n.md` before touching routes, links or copy.

## Stack

SvelteKit 3 / Svelte 5 (runes) / TypeScript, `adapter-cloudflare`, shadcn-svelte (Nova), Tailwind CSS 4. Dev and preview use port 5174.

- Import primitives from `#lib/components/ui/<component>/index.js`. Use the `src/app.css` tokens and `#lib/ui.js` recipes. Read `src/lib/components/ui/README.md` before changing shared recipes; `AdminProductEditor.svelte` is the reference form.
- Domain components compose shared primitives. Write no local `<style>` blocks and use none of the retired global recipes (`.btn`, `.input`, `.panel`, `.wrap`, `.section`, `.led`). Application data, algorithms, camera video/canvas, PDF generation and SVG artwork stay domain work.
- Use semantic tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `text-destructive`), never raw hex. `--muted` is a surface; secondary text uses `--muted-foreground`. Use the shared Button variants and Field, InputGroup, Checkbox and Switch controls. Status badges pair colour with a label or icon.
- Dialogs use the shared `Dialog` ([rules](../../../src/lib/components/ui/README.md)). Inline disclosure uses `Collapsible`; keep the header's force-mounted content and its CSS-only desktop, phone and no-JavaScript presentation.

## Language and routes

- Norwegian at `/`, English at `/en`. All copy lives in `src/lib/i18n/{nb,en}.ts`; every page sits under `src/routes/[[locale=locale]]/`. Put no user-visible text in a component and write no bare internal `href`; use `i18n.href(path)`.
- Buyer routes (`/p`, `/cart`, `/checkout`) sit in the `(sales)` group, whose layout answers 503 (`SALES_CLOSED`) while `SALES_OPEN` is not `"true"`. The route table in `docs/prosjektoversikt.md` §5 links each route to its document.
- The site is dark regardless of OS preference. Print output stays on white.

## Layout and behaviour

- Mobile first: design at 360 px and derive desktop from it (one DOM, CSS-only adaptation, breakpoints 48 and 64 rem). No horizontal page scroll at any width; wide data reflows into stacked rows.
- The document is the only scroll container. The sticky header never hides or resizes, nothing above the fold shifts while loading, and scroll-linked motion is homepage-only. `docs/design-system.md` §4.1-4.2 owns scroll regions, scroll locking, programmatic scrolling and the motion list.
- Keep controls and reading positions stable through interaction; progressive disclosure grows below its trigger. Verify geometry at desktop and phone widths with long text.
- The app owns data freshness: offer no refresh or update buttons, preserve input, selection and focus during background updates, and offer a contextual retry only when a load fails.

## Copy and chrome

- No eyebrow labels above headings; headings name their own sections.
- Add no copy that explains an obvious control or repeats a heading, label or visible state. Keep guidance for a non-obvious constraint, consequence, recovery step or accessible equivalent.
- Show state with an icon, badge or control state, and give screen readers an `sr-only` equivalent. Routine success needs no sentence.
- Confirm in the existing surface; nest no cards or confirmation boxes. A border marks a real grouping, an independent action region or a floating surface.
- Keep visible focus, accessible names and announcements, reduced-motion preferences and WCAG 2.2 AA. State needs a non-colour cue; never convey it with opacity.
- UI copy, components and docs use no em dash and no spaced hyphen or en dash as a sentence break (`bun run check:dashes` fails on them). Unspaced en dashes stay for ranges (`1–200`).

## Domain safety

- Render payment as self-reported, never verified ([rule](../../../docs/website-guide.md#4-guest-checkout)).
- A failed stock fetch renders "Unavailable", never "0 in stock".
- Scanning a QR never registers a purchase by itself.
