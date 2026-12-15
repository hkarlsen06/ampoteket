<script lang="ts">
	import Icon from '#lib/Icon.svelte';
	import ShoppingCartIcon from 'phosphor-svelte/lib/ShoppingCartIcon';
	import ListIcon from 'phosphor-svelte/lib/ListIcon';
	import StorefrontIcon from 'phosphor-svelte/lib/StorefrontIcon';
	import WrenchIcon from 'phosphor-svelte/lib/WrenchIcon';
	import TranslateIcon from 'phosphor-svelte/lib/TranslateIcon';
	import XIcon from 'phosphor-svelte/lib/XIcon';
	import QrCodeIcon from 'phosphor-svelte/lib/QrCodeIcon';
	import ChatsIcon from 'phosphor-svelte/lib/ChatsIcon';
	import NewspaperIcon from 'phosphor-svelte/lib/NewspaperIcon';
	import CalendarDotsIcon from 'phosphor-svelte/lib/CalendarDotsIcon';
	import { onMount, setContext, untrack } from 'svelte';
	import { AdminContext, setAdminContext } from '#lib/admin-context.svelte.js';
	import { ConvexAuthClient } from '#lib/convex-auth.svelte.js';
	import { setupAuth, setupConvex, useAuth } from 'convex-svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { pageContainer } from '#lib/ui.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { createCartStore, setCartContext } from '#lib/cart.js';
	import Scanner from '#lib/Scanner.svelte';
	import { isPrivateRoute } from '#lib/private-route.js';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import {
		htmlLang,
		localeFromPathname,
		localizeCurrentUrl,
		localizeHref,
		locales,
		messagesFor,
		ogLocale,
		DISCORD_INVITE,
		INSTAGRAM,
		PROD_ORIGIN,
		SOCIAL_CARD,
		setI18n,
		stripLocale,
		type I18n
	} from '#lib/i18n/index.js';

	let { data, children } = $props();

	// One context for the whole tree: current locale, its messages, and a link
	// rewriter. Getters keep it reactive across client-side navigation.
	const i18n: I18n = setI18n({
		get locale() {
			return data.locale;
		},
		get m() {
			return messagesFor(data.locale);
		},
		href: (path: string) => localizeHref(path, data.locale)
	});
	const m = $derived(i18n.m);
	// One Convex client and one Auth session for the header and every page. Admin
	// membership is a live subscription, so revocation shows without polling.
	const convexUrl = untrack(() => data.convex?.url ?? null);
	// Production is *.convex.cloud; development reaches its local backend through the dev server.
	const client = convexUrl ? setupConvex(convexUrl, { skipConvexDeploymentUrlCheck: !new URL(convexUrl).hostname.endsWith('.convex.cloud') }) : null;
	const auth = convexUrl ? new ConvexAuthClient(convexUrl) : null;
	if (client && auth) setupAuth(() => auth.provider);
	const serverAuth = client ? useAuth() : null;
	const admin = setAdminContext(untrack(() => new AdminContext(data.convex, client, auth, serverAuth)));
	onMount(() => { admin.start(); });

	/** Current path with the locale prefix removed, so the picker can swap it. */
	const bare = $derived(stripLocale(page.url.pathname));
	const homeSections = ['workshop', 'equipment', 'shelf', 'join'] as const;
	const home = $derived(bare === '/');
	const privatePage = $derived(isPrivateRoute(page.route.id, page.url.pathname));
	// Admin is its own workspace: the header keeps the wordmark and menu but drops the buyer
	// links, and no public footer follows the page.
	const adminPage = $derived(isCurrent('/admin'));
	const buyerScanPage = $derived(data.salesOpen && !adminPage && (bare === '/' || bare === '/p' || bare.startsWith('/p/') || bare === '/cart'));

	/** Always the production URL, never a preview origin; see PROD_ORIGIN. */
	const canonical = $derived(PROD_ORIGIN + localizeHref(bare, data.locale));

	// A layout-owned store is shared with product/cart pages, never across SSR requests.
	const cart = setCartContext(createCartStore());
	onMount(() => cart.start());
	const cartCount = $derived($cart.status === 'ready' ? $cart.lines.length : null);

	// `<html lang>` is rendered by hooks.server.ts; keep it right after a
	// client-side navigation between languages.
	$effect(() => {
		document.documentElement.lang = htmlLang[localeFromPathname(page.url.pathname)];
	});

	type NavLink = {
		href: string;
		label: string;
		icon: typeof StorefrontIcon;
		external?: boolean;
		/** Accessible name when it says more than the label. */
		name?: string;
		badge?: string;
	};
	// Closed sales (SALES_OPEN) hide every way into the catalog, cart and scanner;
	// `showAdmin` waits for an active membership check.
	const showAdmin = $derived(admin.status === 'ready');
	const links = $derived({
		admin: { href: '/admin', label: m.header.admin, icon: WrenchIcon },
		catalog: { href: '/p', label: m.header.parts, icon: StorefrontIcon },
		cart: {
			href: '/cart',
			label: m.header.cart,
			icon: ShoppingCartIcon,
			name: m.header.cart + (cartCount !== null ? m.header.cartLines(cartCount)
				: $cart.status === 'initializing' ? m.header.cartLoading : m.header.cartUnavailable),
			// A neutral count, only when there is something to count; red means error or empty stock.
			badge: $cart.status !== 'initializing' && cartCount !== 0 ? String(cartCount ?? '?') : undefined
		},
		news: { href: '/news', label: m.header.news, icon: NewspaperIcon },
		calendar: { href: '/events', label: m.header.calendar, icon: CalendarDotsIcon },
		contact: { href: '/contact', label: m.header.contact, icon: ChatsIcon }
	} satisfies Record<string, NavLink>);

	function isCurrent(href: string) {
		return bare === href || bare.startsWith(href + '/');
	}
	function linkAttrs(link: NavLink) {
		return link.external
			? { href: link.href, target: '_blank', rel: 'external noopener' }
			: { href: i18n.href(link.href), 'aria-current': isCurrent(link.href) ? ('page' as const) : undefined };
	}

	// Above 40rem the header row holds the wordmark, then icon links grouped as Admin
	// and shop, then the menu button; the menu holds Contact, the scanner and the language picker. On phones the
	// destinations move into the menu and the scanner floats (Scanner.svelte).
	// Pure enhancement: `html.no-js` (src/app.html) hides the button and leaves
	// the menu open, so the links are reachable without JavaScript.
	let menuOpen = $state(false);
	let headerEl: HTMLElement | undefined = $state();
	let menuButton = $state<HTMLButtonElement | null>(null);

	// Following a link leaves the menu behind, including on client-side navigation.
	afterNavigate(({ shallow }) => {
		if (!shallow) menuOpen = false;
	});

	function onKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !menuOpen) return;
		menuOpen = false;
		menuButton?.focus();
	}

	let scanner = $state<Scanner>();
	// The home hero docks its own phone trigger for the same dialog.
	setContext('scanner', () => scanner?.show());
	function openScanner() {
		// Focus the menu button first: the dialog returns focus there, not to the hidden menu row.
		menuOpen = false;
		menuButton?.focus();
		scanner?.show();
	}

	function onPointerdown(event: PointerEvent) {
		if (menuOpen && !headerEl?.contains(event.target as Node)) menuOpen = false;
	}
</script>

<svelte:window onkeydown={onKeydown} onpointerdown={onPointerdown} />

<svelte:head>
	{#if privatePage}
		<meta name="robots" content="noindex, nofollow" />
		<meta name="referrer" content="no-referrer" />
	{:else}
	<link rel="canonical" href={canonical} />
	{#each locales as loc (loc)}
		<link
			rel="alternate"
			hreflang={htmlLang[loc]}
			href={PROD_ORIGIN + localizeHref(bare, loc)}
		/>
	{/each}
	<link rel="alternate" hreflang="x-default" href={PROD_ORIGIN + bare} />

	<!-- Link previews. Without these, ampoteket.no pasted into a chat renders as a
	     bare grey link, the most-seen unstyled surface the site has. og:title and
	     og:description are per page, beside that page's <title>. -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Ampoteket" />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content={ogLocale[data.locale]} />
	{#each locales.filter((loc) => loc !== data.locale) as loc (loc)}
		<meta property="og:locale:alternate" content={ogLocale[loc]} />
	{/each}
	<meta property="og:image" content={PROD_ORIGIN + SOCIAL_CARD} />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={m.social.imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
	{/if}
</svelte:head>

<a class="absolute -top-25 left-[var(--gutter)] z-100 rounded-md bg-warning px-4 py-3 font-bold text-on-warning no-underline focus:top-3" href="#main">{m.header.skip}</a>

<!-- The site links use one of two snippets: an icon button with a
     tooltip in the header row, or a full-width row in the menu. The current page is marked by
     shape, never colour alone: a 2 px bar under the icon, or an underlined label as in the language picker. -->
{#snippet iconLink(link: NavLink, className = '')}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} {...linkAttrs(link)} variant="ghost" size="icon-sm"
					class="size-[44px] shrink-0 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 aria-[current=page]:after:bg-current {className}"
					aria-label={link.name ?? (link.external ? `${link.label} ${m.newTab}` : link.label)}>
					<span class="relative inline-flex" aria-hidden="true">
						<Icon icon={link.icon} class="size-5" />
						{#if link.badge}<Badge class="absolute -top-2.5 -right-3.5 h-6 min-w-6 border-2 border-card bg-foreground px-1 font-mono text-background">{link.badge}</Badge>{/if}
					</span>
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content side="bottom">{link.label}</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

{#snippet menuLink(link: NavLink, phoneOnly = false)}
	<li class={phoneOnly ? 'hidden phone:block' : undefined}>
		<Button {...linkAttrs(link)} variant="ghost" class="w-full justify-start px-3 decoration-2 underline-offset-4 aria-[current=page]:underline">
			<Icon icon={link.icon} class="size-5" />{link.label}{#if link.external}<span class="sr-only"> {m.newTab}</span>{/if}
		</Button>
	</li>
{/snippet}

<header class={['site-header sticky top-0 z-40 bg-card', home && 'scheme-night @container no-js:contents']} bind:this={headerEl}>
	<div class={pageContainer({ width: home ? "home" : "wide", class: [home ? "max-w-none px-[max(var(--gutter),3.2%)] no-js:contents" : "max-w-none px-5", "flex min-h-[var(--header-h)] items-center gap-6 py-2 phone:gap-3 phone:py-1 no-js:flex-wrap"] })}>
		<!-- Without JS the menu is always expanded. Keep only the top row sticky
		     so a short screen can scroll past the rest of the links. -->
		<div class={['contents', home && 'no-js:sticky no-js:top-0 no-js:z-40 no-js:flex no-js:min-h-[var(--header-h)] no-js:items-center no-js:gap-3 no-js:border-b no-js:bg-card no-js:px-[var(--gutter)] no-js:@container']}>
			<a class={['mr-auto inline-flex min-h-11 min-w-0 items-center rounded-md font-extrabold text-foreground no-underline', home && 'home-sign']} href={i18n.href('/')} aria-label={m.header.home}>
				{#if home}
					<img class="absolute h-[32px] w-[44px]" src="/brand/sign.svg" alt="" width="44" height="32" />
				{/if}
				<img class="h-auto w-44 phone:w-36" src="/brand/wordmark.svg" alt="Ampoteket" width="756" height="139" />
			</a>
			{#if home}
				<nav aria-label={m.home.nav.label} class="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 text-sm @min-[64rem]:flex">
					{#each homeSections as section (section)}
						<a class="inline-flex min-h-11 min-w-11 items-center justify-center text-muted-foreground no-underline transition-colors hover:text-foreground focus-visible:text-foreground"
							href={i18n.href('/') + '#' + section} onclick={() => menuOpen = false}>{m.home.nav[section]}</a>
					{/each}
				</nav>
			{/if}
			<!-- Admin, then catalog and cart with no gap between them. Admin enters on the left once
			     confirmed, so nothing else moves. On phones only the cart stays; the rest are menu rows.
			     Discord and Instagram appear below the hero and in the footer. -->
			{#if !adminPage}
			<Tooltip.Provider>
				{#if showAdmin}{@render iconLink(links.admin, 'phone:hidden')}{/if}
				{#if data.salesOpen}<div class="flex">{@render iconLink(links.catalog, 'phone:hidden')}{@render iconLink(links.cart, 'header-cart')}</div>{/if}
			</Tooltip.Provider>
			{/if}
		</div>
		{#if buyerScanPage}<Scanner bind:this={scanner} config={data.convex} />{/if}
		<!-- Desktop: a floating panel hanging from the header under the button. Phone: a full-width panel under the header bar. -->
		<Collapsible.Root bind:open={menuOpen} class="relative flex phone:static no-js:contents">
			<Collapsible.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" size="icon" class="menu-toggle size-[48px] no-js:hidden" bind:ref={menuButton} aria-label={m.header.menuToggle}>
						{#if menuOpen}<Icon icon={XIcon} class="size-5" aria-hidden="true" />{:else}<Icon icon={ListIcon} class="size-5" aria-hidden="true" />{/if}
					</Button>
				{/snippet}
			</Collapsible.Trigger>
			<Collapsible.Content forceMount id="site-menu" class="menu absolute top-[calc(50%+var(--header-h)/2+1px)] right-0 z-10 hidden w-64 rounded-lg border bg-card p-2 shadow-card data-[state=open]:block phone:inset-x-0 phone:top-full phone:w-auto phone:rounded-none phone:border-0 phone:px-[calc(var(--gutter)-0.75rem)] phone:pt-2 phone:pb-3 phone:shadow-none no-js:relative no-js:inset-auto no-js:block no-js:w-full no-js:rounded-none no-js:border-0 {home ? 'no-js:px-[var(--gutter)]' : 'no-js:px-0'} no-js:pt-2 no-js:pb-3 no-js:shadow-none">
			<Separator class="absolute inset-x-0 top-0 hidden no-js:block" />
			<!-- Phone: catalog and Admin, which desktop has in the header row; then News, Calendar and Contact at every width. -->
			{#if !adminPage}
			<nav aria-label={m.header.menu}>
				<ul class="m-0 flex list-none flex-col p-0">
					{#if data.salesOpen}{@render menuLink(links.catalog, true)}{/if}
					{#if showAdmin}{@render menuLink(links.admin, true)}{/if}
					{@render menuLink(links.news)}
					{@render menuLink(links.calendar)}
					{@render menuLink(links.contact)}
				</ul>
			</nav>
			{/if}
			{#if buyerScanPage}
				<Button variant="ghost" class="w-full justify-start px-3 phone:hidden no-js:hidden" aria-haspopup="dialog" onclick={openScanner}>
					<Icon icon={QrCodeIcon} class="size-5" aria-hidden="true" />{m.scanner.open}
				</Button>
			{/if}
			<nav class={['relative flex items-center', !adminPage && 'mt-2 pt-2']} aria-label={m.header.language}>
				{#if !adminPage}<Separator class="absolute inset-x-0 top-0" />{/if}
				<Icon icon={TranslateIcon} class="mx-3 size-5" />
				<ul class="m-0 flex min-w-0 list-none flex-wrap items-center gap-1 p-0">
					{#each locales as loc (loc)}
						<li>
							<Button
								variant="ghost"
								class="px-3 aria-[current=true]:underline aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-4"
								href={localizeCurrentUrl(bare, privatePage ? '' : page.url.search, loc)}
								hreflang={htmlLang[loc]}
								lang={htmlLang[loc]}
								aria-current={loc === data.locale ? 'true' : undefined}
							>{messagesFor(loc).locale.name}</Button>
						</li>
					{/each}
				</ul>
			</nav>
			<Separator class="absolute inset-x-0 bottom-0 hidden phone:block no-js:phone:hidden" />
			</Collapsible.Content>
		</Collapsible.Root>
	</div>
	<Separator />
	{#if home}
		<!-- Homepage only: a hairline over the header's bottom edge that fills as the page scrolls. Decorative. -->
		<span class="scroll-meter no-js:hidden absolute inset-x-0 bottom-0 h-0.5 bg-primary motion-reduce:hidden" aria-hidden="true"></span>
	{/if}
</header>

<main id="main" tabindex="-1" class="min-h-[calc(100dvh-var(--header-h))] flex-[1_0_auto] outline-none">
	{@render children()}
</main>

{#if !adminPage}
<footer class="site-footer @container bg-card text-sm text-muted-foreground">
	<div class={pageContainer({ width: home ? 'home' : 'wide', class: 'grid items-start gap-8 py-10 @min-[64rem]:grid-cols-[1fr_auto] @min-[64rem]:py-14' })}>
		<div>
			<div class="mb-4 flex items-center gap-3 text-lg font-bold text-foreground">
				<img class="rounded-sm" src="/brand/mark-square-64.png" alt="" width="32" height="32" />
				<span>Ampoteket</span>
			</div>
			<p class="leading-relaxed">{m.footer.about}<br />{m.footer.credit}</p>
		</div>
		<nav aria-label={m.footer.links}>
			<ul class={['m-0 grid list-none auto-cols-fr grid-flow-col gap-x-6 p-0 @min-[48rem]:auto-cols-auto @min-[48rem]:grid-rows-2 @min-[48rem]:justify-between @min-[64rem]:gap-x-[clamp(3rem,5vw,5rem)]',
				'[&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:text-foreground [&_a]:no-underline [&_a:hover]:underline [&_a:hover]:underline-offset-4',
				data.salesOpen ? 'grid-rows-4' : 'grid-rows-3']}>
				{#if data.salesOpen}
					<li><a href={i18n.href(links.catalog.href)}>{links.catalog.label}</a></li>
					<li><a href={i18n.href(links.cart.href)}>{links.cart.label}</a></li>
				{/if}
				<li><a href={i18n.href('/news')}>{m.footer.news}</a></li>
				<li><a href={i18n.href('/contact')}>{m.footer.help}</a></li>
				<li><a href={DISCORD_INVITE} target="_blank" rel="external noopener">{m.footer.discord}<span class="sr-only"> {m.newTab}</span></a></li>
				<li><a href={INSTAGRAM} target="_blank" rel="external noopener">{m.footer.instagram}<span class="sr-only"> {m.newTab}</span></a></li>
				<li><a href={i18n.href('/privacy')}>{m.footer.privacy}</a></li>
				<li><a href={i18n.href('/admin')}>{m.header.admin}</a></li>
			</ul>
		</nav>
	</div>
</footer>
{/if}
