# `/p`: catalog

Implemented in `src/routes/[[locale=locale]]/(sales)/p/+page.{server.ts,svelte}`; URL parsing
and search in `src/lib/catalog-search.ts`, reads in `src/lib/catalog.ts`. Also at
`/en/p`.

## 1. Job and layout

Find an active product by code, name, category, specifications or cabinet/drawer, then
open its [product page](page-product.md). Cards have no quick-add: quantities are
chosen on the product page or in the [scanner](scanner.md) confirmation. Scanning alone
never changes a basket.

At 360 px: heading; one search field with its «Søk» button inside (`InputGroup`); reserved error feedback;
product cards; «Vis flere» / "Show more". A query that is exactly one existing code
opens that product (also without JavaScript). Searching by name or code and picking a
drawer are the two ways in, presented like a login screen's alternatives: below 64rem a
hairline with «eller» / "or" separates the search form from a full-width «Hyllekart» /
"Shelf map" button; from 64rem they share one row, `search · eller · Hyllekart`. The
divider and button hide without JavaScript. «Filtre» sits below, since it narrows either way.
Under it, a wrapping row of category shortcuts (`nav` of plain links, in catalog order)
is the quick way to one family: an unselected shortcut opens `?category=<name>` alone,
a selected one (filled, with a check and `aria-current`) removes its category. Both
keep the text and location and drop specification conditions and the cursor. They
work without JavaScript and are omitted when the server could not read the categories. The
map button opens the shelf map in a `Dialog` sheet (`shelfPickerSheet`): a content-height
bottom sheet within thumb reach below 48rem, a narrow right-hand panel from 48rem, sized
so a whole cabinet fits without scrolling: tapping a cabinet zooms in, and tapping a drawer goes straight
to `/p?bin=<id>`, a new search by placement, with no apply step. With a location
selected the map opens on its cabinet, and «Fjern utvalg» in its header clears the
location while keeping the rest of the search. «Filtre» opens a `Dialog` with category and specification controls;
dismissing it discards the draft and returns focus. No match-count or refresh toolbar;
retry appears only on failure.

Each card is one link with name, the line that tells it from look-alikes, code, category (omitted when the name starts with it),
price and unit (or the «Kun utlån» badge for a borrow-only product), coordinates and recorded quantity with a status icon. Long text wraps,
never truncates. One, two (48rem) or three (64rem) columns, same DOM order; controls
stay above the results. Updates never move scroll or focus. Category images come from
`src/lib/CategoryGraphic.svelte` ([sources](../assets/components/README.md)); add an
asset and mapping when a new family needs one.

## 2. Loading and ownership

The server validates the URL and fetches the first page with `readCatalogPage` (50
rows), alongside `readCatalogFacets` for the category shortcuts, so they render with the
page and never push the results down later. Both are the public Convex queries
`catalog.page` and `catalog.facets`, called through `ConvexHttpClient` on the server.
`catalog.page` searches, filters and orders the whole active catalog before it
pages, so search and exact lookup work without JavaScript or a full-catalog read in
the browser.

The browser reads `catalog.facets` for category choices and the selected category's
recorded values. Only filter controls wait for facets; failures get a retry in the
dialog, and late responses never replace a draft. Main search changes only `q` and keeps
the submitted filters. Search text typed but not submitted survives reload and Back
(a SvelteKit `snapshot`).

Opening the shelf map reads `catalog.shelfMap`. The map is `LabelShelfSelection` in its
single-drawer pick mode, shared with [label printing](page-labels.md). Shared links may
still carry several `cabinet`/`bin` IDs: locations combine with OR, a cabinet filter
follows its current drawers and a drawer filter follows a moved drawer. A location that
no longer exists stays an error until cleared, never silently broadening results.

**Paging.** Within 300 px of the end, or on "Show more", fetch the page after the last
code; keep cards, focus and scroll. The page's `complete` flag, not its length, says
nothing follows. Duplicate rows or a failed page stop loading and retry that
page; never restart and mix traversals. Appends are announced politely. A new query
resets the rows. Back restores rows before scroll, and the submitted query, not an
unsaved draft. The count covers visible products only. A vanished cursor offers a
return to page one. Without JavaScript, next-page links replace infinite loading.

## 3. URL and matching rules

Build query strings with `URLSearchParams` and links with `i18n.href`; the same query
works in both locales. Saved data is plain text; never interpret markup.

| Parameter | Meaning |
|---|---|
| `code` | Homepage code form. Trim, uppercase, validate the 1–40 character code grammar, redirect to `/p/[code]`. Wins over browse parameters. Invalid input shows an error. |
| `q` | Text, at most 200 characters. Exactly one existing code (no filters, no cursor) redirects to `/p/[code]`; otherwise, or if the probe fails, it is a text search. |
| `category` | Exact saved `category_name` (the public response has no category ID). Repeatable, OR. |
| `cabinet`, `bin` | Lowercase UUIDs of live cabinets/drawers, up to 100 and 4,096. Repeatable, OR. |
| `eq.<attribute_code>` | Exact numeric, text or boolean value. |
| `min.<…>`, `max.<…>` | Inclusive numeric bounds in the canonical unit. |
| `after` | Last displayed code, for the next page. |

- Only `category`, `cabinet` and `bin` repeat. Duplicates, repeated other keys, exact
  plus range on one attribute, bad decimals or booleans, `min > max`, type mismatches
  and unknown or archived categories, attributes or locations are visible errors with a
  way to remove them. Never drop a filter and broaden results.
- Ignore unrecognized keys and allowlist the names above when serializing; never echo
  arbitrary parameters into canonical, alternate or social URLs.
- `catalog.page` validates `after` against active products (`CATALOG_CURSOR_MISSING`).

**Search** splits `q` on whitespace, normalizes and case-folds, and requires every term
in the code (with or without hyphens), either name, description, category (both
languages) or a formatted specification. A measurement also matches without the space
before its unit (`10k`, `10kΩ` and `100n` find `10 kΩ` and `100 nF`). Substring only:
no fuzzy ranking, no guessing from model names. Results keep the catalog order.

**Default browsing.** With no text, category, specification or location selected,
show only products with a recorded quantity greater than zero. Take one product
from each category in turn, then repeat, preserving the order below within each
category, and exclude unavailable rows after ordering. This is deterministic across
pages and locales. Search and filters
still include zero and negative balances in the ordinary catalog order. No shuffle
or extra control is needed. The client requests `discover: true` for this view;
complete-catalog reads retain every active product.

**Order for search and filters.** Categories in the standard picker order
(`productTypes`), then other categories by name, then products without a category. Within a category, products sort
by its primary specification, the first entry of `categorySpecifications` (resistors by
resistance, capacitors by capacitance, LEDs by colour; Miscellaneous has none), with
products lacking that value after the rest; then by Norwegian name and code.
`catalog.page` applies this order from `catalogSort`; facet categories use the same order.
Staff product search uses the same matcher (`catalogSearchText`).

**Look-alikes.** Products in one category with the same primary value (two 680 pF
capacitors), or without one the same name, show what tells them apart under the name:
`distinguishing` from `catalog.page` and `catalog.product` ([rule](api-contract.md#catalog-and-topology)),
formatted by `productVariants` as a value that names itself ("350 V") or with its field
name ("Kapsling: TO-220"), each in an outline `Badge` under the name (`VariantBadges`).
The badges are part of the heading and link text, with hidden commas between them, so
look-alike links have different names. The backend computes it over the whole catalog, so it is
present on the first render and never appears as more rows load. Products with no
differing specification look identical until staff enter one. The same line follows
`ProductIdentity` to the [product page](page-product.md), scanner and [cart](page-cart.md).

**Compact codes.** Manual lookup trims and ignores case and tries the exact code first.
Only a valid empty response permits retrying eight characters as three letters, hyphen,
five hex digits (`res00026` → `RES-00026`). Never drop zeros, guess digits or treat a
failed read as missing. This applies to the homepage, catalog, product route and cart
input; scanned and pasted label URLs use exact lookup only.

**Filters.** Categories are OR; categories, locations, text and each specification
condition are AND. Specification controls appear when exactly one category is selected,
from values recorded for it. Text matches case-sensitively; booleans are any/yes/no.
Selected options stay visible at zero matches. A missing value matches no condition and
never becomes `0`, `false` or empty. A range (250–400 V) matches every condition it
overlaps (`min.voltage=300`, `max.voltage=250`, `eq.voltage=400`), offers both bounds as
slider values and is found by either bound in search; it displays as one value
("250–400 V", `formatSpecificationNumber`). Changing category clears its specification draft.

Numeric specifications use a two-handle `Slider` over the category's distinct recorded
values. A handle at either end removes that bound, so parts without the value are not
excluded. Joined handles submit `eq.`. A restored link keeps its exact values until a
handle moves.

**Decimals.** Conditions are decimal strings; the URL uses a dot and no grouping.
Compare normalized strings; never `parseFloat`, `Number` or the six-decimal quantity
validator (a slider handle is a tick index). SI prefixes come only from the explicit
unit table (`0.000000000005 F` → `5 pF`), shifting digits without rounding. Tests must
cover values below six fractional digits and beyond JavaScript's exact integer range.

## 4. States

| State | Page behavior |
|---|---|
| Facets loading | Rows and search work; only filter controls wait. |
| Matching products | Results, with more appended; zero/negative balances stay visible in search and filtered views. |
| No available stock | Say no parts are in stock, distinct from zero search matches. |
| Zero matches | Keep the filters and offer to clear them. |
| HTTP, network, decoding or paging failure | Unavailable with retry; keep query and previous rows. |
| Camera denied or unknown QR | Manual entry stays usable in the scanner dialog. |

Stock badges pair a label with an icon. A negative balance is shown, never clamped to
zero. Buyers see no low-stock state; the minimum is staff-only.

## 5. Acceptance

`./scripts/test-web.sh --shop` covers catalog, product and cart in a browser
(1,000 products, filters, paging failures, no JavaScript). Results and open checks are in
[VALIDATION.md](../VALIDATION.md).
