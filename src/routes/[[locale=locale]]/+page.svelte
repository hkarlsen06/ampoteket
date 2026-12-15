<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import type { createSolderingPointer } from '#lib/soldering-pointer.js';
	import Icon from '#lib/Icon.svelte';
	import XIcon from 'phosphor-svelte/lib/XIcon';
	import MapTrifoldIcon from 'phosphor-svelte/lib/MapTrifoldIcon';
	import QrCodeIcon from 'phosphor-svelte/lib/QrCodeIcon';
	import ArrowRightIcon from 'phosphor-svelte/lib/ArrowRightIcon';
	import ArrowDownIcon from 'phosphor-svelte/lib/ArrowDownIcon';
	import QuotesIcon from 'phosphor-svelte/lib/QuotesIcon';
	import PlusIcon from 'phosphor-svelte/lib/PlusIcon';
	import ClockIcon from 'phosphor-svelte/lib/ClockIcon';
	import NewspaperIcon from 'phosphor-svelte/lib/NewspaperIcon';
	import InstagramLogoIcon from 'phosphor-svelte/lib/InstagramLogoIcon';
	import LinkedinLogoIcon from 'phosphor-svelte/lib/LinkedinLogoIcon';
	import MapPinIcon from 'phosphor-svelte/lib/MapPinIcon';
	import DiscordLogo from '#lib/DiscordLogo.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import StateBadge from '#lib/StateBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Item from '#lib/components/ui/item/index.js';
	import Led from '#lib/Led.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import Brackets from '#lib/Brackets.svelte';
	import type { PageData } from './$types';
	import { pageContainer, formActions, sheetBody, shelfPickerSheet } from '#lib/ui.js';
	import { goto } from '$app/navigation';
	import { DISCORD_INVITE, GOOGLE_MAPS, INSTAGRAM, LINKEDIN, MAZEMAP, PROD_ORIGIN, THE_RESISTANCE, getI18n } from '#lib/i18n/index.js';

	let { data }: { data: PageData } = $props();
	const i18n = getI18n();
	const m = $derived(i18n.m.home);

	// Scroll carries the printer camera (degrees) from a raised front-right view down
	// to an eye-level front-left view; the mouse offsets it within that envelope.
	const PRINTER_START = { azimuth: 30, polar: 62 };
	const PRINTER_END = { azimuth: -25, polar: 90 };
	const POINTER_TURN = 30, POINTER_TILT = 15;
	// The soldering clip plays as its stage centre crosses these viewport-height fractions.
	const SOLDERING_START = 1.1, SOLDERING_END = 0.35;

	const ARTICLE =
		'https://www.oslomet.no/studier/studenthistorier/ampoteket-skrur-opp-spenningen';
	// Association tags link to a site when the association has one (RoboMEK has none).
	// The linked tag looks like the others by design; hover and focus still show it.
	const ASSOCIATION_SITES: Record<string, string> = {
		'The Resistance': 'https://foreninger.sio.no/foreninger/the-resistance'
	};

	// Staff shortcut: holding the catalog button opens the admin pages instead.
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let held = false;
	function startHold(event: PointerEvent) {
		if (event.button !== 0) return;
		held = false;
		holdTimer = setTimeout(() => { held = true; goto(i18n.href('/admin')); }, 600);
	}
	function cancelHold() { clearTimeout(holdTimer); }

	const openScanner = getContext<() => void>('scanner');
	// On phones the scanner sits beside the catalog button; the floating trigger
	// (Scanner.svelte) stays hidden until this one scrolls out of view.
	let scanDock = $state<HTMLElement | null>(null);
	let scanDocked = $state(true);
	$effect(() => {
		if (!scanDock) return;
		const dock = scanDock;
		let observer: IntersectionObserver | undefined;
		// Reobserve after rotation: the header height, and so the margin, follows the width.
		const resize = new ResizeObserver(() => {
			observer?.disconnect();
			const header = getComputedStyle(document.documentElement).getPropertyValue('--header-h') || '0px';
			observer = new IntersectionObserver(([entry]) => { scanDocked = entry.boundingClientRect.bottom >= (entry.rootBounds?.top ?? 0); }, { rootMargin: `-${header} 0px 0px`, threshold: 0 });
			observer.observe(dock);
		});
		resize.observe(dock);
		return () => { resize.disconnect(); observer?.disconnect(); };
	});
	// Discord's online members load through the Worker once their card is about a screen
	// away. undefined: loading; null: unavailable, never shown as 0.
	type DiscordStatus = 'online' | 'idle' | 'dnd';
	type DiscordMembers = { online: number; members: { name: string; status: DiscordStatus; avatar: string | null }[] };
	// Discord's own shapes carry the status; the colour only repeats it.
	const discordStatusColor: Record<DiscordStatus, string> = { online: 'text-success', idle: 'text-foreground', dnd: 'text-destructive' };
	let discord = $state<DiscordMembers | null>();
	let discordCard = $state<HTMLElement | null>(null);
	let discordStatus = $state<HTMLElement>();
	async function loadDiscord(retry = false) {
		const body = await fetch('/api/discord').then((response) => response.ok ? response.json() as Promise<DiscordMembers> : null).catch(() => null);
		discord = typeof body?.online === 'number' && Array.isArray(body.members) ? body : null;
		// The retry button leaves with the error, so keep focus in the status line.
		if (retry && discord) discordStatus?.focus({ preventScroll: true });
	}
	$effect(() => {
		if (!discordCard) return;
		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			void loadDiscord();
		}, { rootMargin: '100% 0px' });
		observer.observe(discordCard);
		return () => observer.disconnect();
	});

	const stripLink = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm text-night-foreground/80 no-underline hover:text-night-foreground';
	const stripLinks = $derived([
		{ href: DISCORD_INVITE, label: m.links.discord, icon: DiscordLogo },
		{ href: INSTAGRAM, label: m.links.instagram, icon: InstagramLogoIcon },
		{ href: GOOGLE_MAPS, label: m.links.maps, icon: MapPinIcon },
		{ href: LINKEDIN, label: m.links.linkedin, icon: LinkedinLogoIcon }
	]);
	// Photograph derivatives from scripts/build-photos.ts.
	const photoSrcset = (name: string) => [960, 1280, 1920, 2560].map((width) => `/photos/${name}-${width}.webp ${width}w`).join(', ');

	let code = $state('');
	let showModels = $state(false);
	let solderingFailed = $state(false);
	let printerSrc = $state<string>(), solderingSrc = $state<string>();
	let shelfOpen = $state(false), shelfMounted = $state(false);
	let shelfBody = $state<HTMLDivElement>();
	let printerStage = $state<HTMLDivElement>();
	let solderingStage = $state<HTMLDivElement>();
	// Oslo wall time for the hero's status strip; a placeholder of the same width until mounted.
	let clock = $state('--:--:--');
	// OsloMet's Pilestredet building hours (student.oslomet.no/apningstider): Mon–Fri
	// 06–22, weekends 08–22, card and PIN after 16. Known limit: public holidays follow the
	// weekend hours and are not modelled, so a weekday holiday reads open from 06 not 08.
	let open = $state<boolean>();

	onMount(() => {
		const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
		const tick = () => {
			const t = Object.fromEntries(format.formatToParts(new Date()).map((part) => [part.type, part.value]));
			clock = `${t.hour}:${t.minute}:${t.second}`;
			open = +t.hour < 22 && +t.hour >= (t.weekday === 'Sat' || t.weekday === 'Sun' ? 8 : 6);
		};
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	});

	onMount(() => {
		let mounted = true;
		let frame = 0;
		let pointerX = 0, pointerY = 0;
		let solderingX = 0, solderingY = 0;
		let solderingPointer: ReturnType<typeof createSolderingPointer> = null;
		let unpacking = false;
		const stage = printerStage;
		const soldering = solderingStage;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		// Give the viewer a short head start without fetching both models for catalog visitors.
		let near = false;
		const nearby = new IntersectionObserver((entries) => {
			if (!entries.some((entry) => entry.isIntersecting)) return;
			near = true;
			nearby.disconnect();
			updateModels();
		}, { rootMargin: '160px 0px' });
		const rotatePrinter = () => {
			const viewer = printerStage?.querySelector('model-viewer');
			if (!viewer || !printerStage) return;
			const box = printerStage.getBoundingClientRect();
			const progress = Math.max(0, Math.min(1, (window.innerHeight - box.top) / (window.innerHeight + box.height)));
			const pose = (key: 'azimuth' | 'polar', offset: number) => {
				const [start, end] = [PRINTER_START[key], PRINTER_END[key]];
				return Math.max(Math.min(start, end), Math.min(Math.max(start, end), start + (end - start) * progress + offset));
			};
			// Decreasing camera azimuth makes the printer turn counterclockwise from above.
			viewer.setAttribute('camera-orbit', `${pose('azimuth', -pointerX * POINTER_TURN)}deg ${pose('polar', -pointerY * POINTER_TILT)}deg 1.4m`);
		};
		const updatePoses = () => {
			frame = 0;
			rotatePrinter();
			const viewer = soldering?.querySelector('model-viewer');
			if (!soldering || !viewer?.loaded) return;
			const box = soldering.getBoundingClientRect();
			const progress = Math.max(0, Math.min(1, (innerHeight * SOLDERING_START - box.top - box.height / 2) / (innerHeight * (SOLDERING_START - SOLDERING_END))));
			// A paused looping clip wraps at its exact duration; retain the contact pose.
			const time = progress * Math.max(0, viewer.duration - .000001);
			// Seeking also queues a render of the local iron/cable changes below.
			viewer.currentTime = time;
			solderingPointer?.update(solderingX, solderingY, progress);
		};
		const queueRotation = () => { if (showModels && !frame) frame = requestAnimationFrame(updatePoses); };
		const followPointer = (event: PointerEvent) => {
			if (!stage || event.pointerType !== 'mouse' || reducedMotion.matches) return;
			const box = stage.getBoundingClientRect();
			pointerX = Math.max(-1, Math.min(1, 2 * (event.clientX - box.left) / box.width - 1));
			pointerY = Math.max(-1, Math.min(1, 2 * (event.clientY - box.top) / box.height - 1));
			queueRotation();
		};
		const resetPointer = () => { pointerX = pointerY = 0; queueRotation(); };
		const followSoldering = (event: PointerEvent) => {
			if (!soldering || event.pointerType !== 'mouse' || reducedMotion.matches) return;
			const box = soldering.getBoundingClientRect();
			solderingX = Math.max(-1, Math.min(1, 2 * (event.clientX - box.left) / box.width - 1));
			solderingY = Math.max(-1, Math.min(1, 2 * (event.clientY - box.top) / box.height - 1));
			queueRotation();
		};
		const resetSoldering = () => { solderingX = solderingY = 0; queueRotation(); };
		const loadSoldering = async () => {
			const viewer = soldering?.querySelector('model-viewer');
			if (!viewer?.loaded) return;
			const { createSolderingPointer } = await import('#lib/soldering-pointer.js');
			if (!mounted || !viewer.isConnected) return;
			solderingPointer?.dispose();
			solderingPointer = createSolderingPointer(viewer);
			queueRotation();
		};
		const webgl = () => {
			try { const canvas = document.createElement('canvas'); return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl')); }
			catch { return false; }
		};
		// Cloudflare serves model/gltf-binary uncompressed, so the models ship gzipped
		// (scripts/compress-model.sh) and are unpacked here into object URLs. A server
		// that labels .gz as Content-Encoding (Vite's) has the browser unpack it first.
		const unpack = async (name: string) => {
			const response = await fetch(`/models/${name}.glb.gz`);
			if (!response.ok) throw new Error(`Model ${name}: HTTP ${response.status}`);
			let blob = await response.blob();
			const [a, b] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
			if (a === 0x1f && b === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
			if (!mounted) throw new Error('Unmounted');
			return URL.createObjectURL(blob);
		};
		const updateModels = () => {
			if (reducedMotion.matches) {
				pointerX = pointerY = 0;
				solderingX = solderingY = 0;
				solderingPointer?.dispose();
				solderingPointer = null;
				showModels = false;
				return;
			}
			if (!near) return;
			// Without WebGL model-viewer cannot render (and throws while syncing its
			// camera); the still renders are the complete fallback.
			if (!webgl()) { showModels = false; return; }
			// Data Saver keeps the posters: the viewer and models are about 1.5 MB.
			if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
			if (!unpacking) {
				unpacking = true;
				// A printer that fails keeps its poster; the soldering stage swaps to its still.
				unpack('bambu-p2s').then((url) => { printerSrc = url; }, () => {});
				unpack('soldering-station').then((url) => { solderingSrc = url; }, () => { if (mounted) solderingFailed = true; });
			}
			void import('@google/model-viewer')
				.then(({ ModelViewerElement }) => {
					// model-viewer uses three's bundled meshopt decoder once a script at this
					// location loads; an empty inline script enables it without a network request.
					ModelViewerElement.meshoptDecoderLocation = 'data:text/javascript,';
					if (mounted && !reducedMotion.matches) { showModels = true; queueRotation(); }
				})
				.catch(() => { if (mounted) showModels = false; });
		};
		for (const target of [stage, soldering]) if (target) nearby.observe(target);
		reducedMotion.addEventListener('change', updateModels);
		window.addEventListener('scroll', queueRotation, { passive: true });
		window.addEventListener('resize', queueRotation);
		stage?.addEventListener('pointermove', followPointer);
		stage?.addEventListener('pointerleave', resetPointer);
		soldering?.addEventListener('load', loadSoldering, true);
		soldering?.addEventListener('pointermove', followSoldering);
		soldering?.addEventListener('pointerleave', resetSoldering);
		return () => {
			mounted = false;
			for (const url of [printerSrc, solderingSrc]) if (url) URL.revokeObjectURL(url);
			nearby.disconnect();
			cancelAnimationFrame(frame);
			solderingPointer?.dispose();
			reducedMotion.removeEventListener('change', updateModels);
			window.removeEventListener('scroll', queueRotation);
			window.removeEventListener('resize', queueRotation);
			stage?.removeEventListener('pointermove', followPointer);
			stage?.removeEventListener('pointerleave', resetPointer);
			soldering?.removeEventListener('load', loadSoldering, true);
			soldering?.removeEventListener('pointermove', followSoldering);
			soldering?.removeEventListener('pointerleave', resetSoldering);
		};
	});

	function revealShelfSection(section: HTMLElement) {
		if (!shelfOpen || !shelfBody) return;
		shelfBody.scrollTo({ top: shelfBody.scrollTop + section.getBoundingClientRect().top - shelfBody.getBoundingClientRect().top - 16, behavior: 'instant' });
		section.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
	}

	// Without JS the form submits GET /p?code=…; with JS we go straight to /p/[code].
	function openCode(event: SubmitEvent) {
		const clean = code.trim().toUpperCase();
		if (!/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(clean)) return; // native validation shows the message
		event.preventDefault();
		goto(i18n.href(`/p/${encodeURIComponent(clean)}`));
	}

	const homeWidth = pageContainer({ width: 'home' });
	const sectionTitle = 'text-[clamp(2rem,1.5rem+2vw,3.25rem)] leading-[1.08] tracking-[-0.035em]';
	const panelTitle = 'text-[clamp(1.5rem,1.25rem+1vw,2rem)] tracking-tight';
	const panelList = 'm-0 list-none p-0';
	const panelItem = 'flex items-baseline gap-4 py-3';
	const panelMarker = 'size-1.5 shrink-0 -translate-y-0.5 bg-primary';
	// A pad centred on the timeline's trace (the list's 2px left border, 1.5rem away)
	// and on the step's first line.
	const timelineStep = 'relative before:absolute before:top-[calc(0.5lh-5px)] before:-left-[calc(1.5rem+6px)] before:size-2.5 before:rounded-full before:bg-primary';
	const leadText = 'text-[clamp(1.125rem,1rem+0.4vw,1.3125rem)] text-muted-foreground';
	const stepTitle = 'text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] font-light tracking-tight';
	const modelStage = 'row-start-1 aspect-square w-full max-w-[24rem] justify-self-center';
	const headingTrace = 'relative mt-5 mb-8 mr-auto bg-primary data-horizontal:h-0.5 data-horizontal:w-14 after:absolute after:top-1/2 after:right-0 after:size-2 after:-translate-y-1/2 after:rounded-full after:bg-primary';

	// Search engines read the site name, logo, address and Instagram profile from this.
	// `<` is escaped so copy can never close the script element. The tag is built here
	// because a literal script tag in the markup would be parsed as a component script.
	const structuredData = $derived(`<script type="application/ld+json">${JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': [
			{ '@type': 'WebSite', name: 'Ampoteket', url: `${PROD_ORIGIN}/`, inLanguage: ['nb', 'en'] },
			{
				'@type': 'Organization', name: 'Ampoteket', url: `${PROD_ORIGIN}/`, logo: `${PROD_ORIGIN}/brand/mark-square-180.png`,
				description: m.description, sameAs: [INSTAGRAM, LINKEDIN],
				address: { '@type': 'PostalAddress', streetAddress: 'Pilestredet 35', addressLocality: 'Oslo', addressCountry: 'NO' }
			}
		]
	}).replaceAll('<', '\\u003c')}${'</'}script>`);
</script>

<svelte:head>
	<title>{m.title}</title>
	<meta name="description" content={m.description} />
	<!-- The site-wide Open Graph tags live in the layout; these two are per page. -->
	<meta property="og:title" content={m.title} />
	<meta property="og:description" content={m.description} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- static, escaped JSON built above -->
	{@html structuredData}
</svelte:head>

<section class="scheme-night bg-night" aria-labelledby="hero-title">
	<div class={pageContainer({ width: 'home', class: 'grid grid-cols-1 items-center gap-6 pt-6 pb-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-8 md:py-16 lg:gap-12 lg:py-20' })}>
		<div class="@container grid min-w-0 grid-cols-1 justify-items-start gap-4 lg:gap-6">
			<h1 id="hero-title" class="w-full text-[clamp(2rem,18cqi,6.5rem)] leading-[0.98] tracking-[-0.04em]">
				{m.hero.title} <span class="block text-night-accent">{m.hero.accent}</span>
			</h1>
			<p class="max-w-[var(--measure-lede)] text-base leading-normal text-night-foreground/80 md:text-lg lg:text-xl">{m.hero.lede}</p>
			<div class={[formActions, 'mt-1 w-full phone:gap-2 lg:gap-4']}>
				{#if data.salesOpen}
					<Button variant="night" class="gap-2 px-2 phone:grow lg:gap-3 lg:min-h-14 lg:px-6 [-webkit-touch-callout:none]" href={i18n.href('/p')} onpointerdown={startHold} onpointerup={cancelHold} onpointerleave={cancelHold} onpointercancel={cancelHold} oncontextmenu={(event) => event.preventDefault()} onclick={(event) => { if (held) { event.preventDefault(); held = false; } }}>{m.hero.parts}<Icon icon={ArrowRightIcon} class="size-5" weight="bold" /></Button>
					<Button variant="night-outline" class="hidden grow px-2 no-js:hidden phone:inline-flex" aria-label={i18n.m.scanner.open} aria-haspopup="dialog" data-scanner-dock={scanDocked || undefined} bind:ref={scanDock} onclick={openScanner}><Icon icon={QrCodeIcon} class="size-5" />{i18n.m.scanner.action}</Button>
				{:else}
					<Badge variant="outline" class="min-h-11 h-auto gap-2 border-transparent px-0 text-base"><Icon icon={ClockIcon} />{m.hero.maintenance}</Badge>
				{/if}
				{#if data.hasNews}
					<Button variant="night-outline" class="px-2 phone:basis-full lg:min-h-14 lg:px-6" href={i18n.href('/news')}><Icon icon={NewspaperIcon} class="size-5" />{m.hero.news}</Button>
				{:else}
					<Button variant="night-outline" class="px-2 phone:hidden lg:min-h-14 lg:px-6" href={i18n.href('/') + '#workshop'}>{m.hero.explore}<Icon icon={ArrowDownIcon} class="size-5" /></Button>
				{/if}
			</div>
		</div>
		<div class="relative isolate row-start-1 grid w-full place-items-center md:col-start-2" aria-hidden="true">
			<div class="absolute inset-x-0 -inset-y-6 bg-[radial-gradient(circle,var(--night-border)_1px,transparent_1.25px)] bg-[size:16px_16px] mask-radial-from-50% mask-radial-to-75% md:-inset-x-8 md:-inset-y-16"></div>
			<!-- Trim the black corners around the board so the grid continues behind it. -->
			<img class="relative w-[min(90%,38svh)] -rotate-6 [clip-path:polygon(0_21%,14%_18%,15%_7%,47%_0,89%_0,100%_64%,100%_78%,12%_100%,0_44%)] md:w-[95%]" src="/circuit-768.webp"
				srcset="/circuit-768.webp 768w, /circuit-1152.webp 1152w" sizes="(min-width: 80rem) 38rem, (min-width: 48rem) 48vw, min(90vw,38svh)"
				width="1152" height="768" fetchpriority="high" alt="" />
			{#each ['top-0 left-0', 'top-0 right-0', 'bottom-0 left-0', 'bottom-0 right-0'] as corner (corner)}
				<Icon icon={PlusIcon} class="absolute size-4 text-night-muted {corner}" />
			{/each}
		</div>
	</div>
	<div class="border-y border-night-border">
		<div class={pageContainer({ width: 'home', class: 'flex flex-wrap items-center justify-between gap-x-6 py-2 text-sm md:py-3' })}>
			<div class="flex grow flex-wrap items-center justify-between gap-x-2 md:gap-x-6 md:justify-start">
				<a href={MAZEMAP} target="_blank" rel="external noopener" class={stripLink}><img src="/mazemap.webp" alt="" width="20" height="20" />{m.hero.place}<span class="sr-only">, {m.hero.map} {i18n.m.newTab}</span></a>
				<a href={m.hero.hoursSource} target="_blank" rel="external noopener" class={stripLink}>
					<span class="grid no-js:hidden">
						{#each [m.hero.open, m.hero.closed] as status (status)}<span class="invisible col-start-1 row-start-1" aria-hidden="true">{status}</span>{/each}
						<span class="col-start-1 row-start-1">{open === undefined ? '' : open ? m.hero.open : m.hero.closed}</span>
					</span>
					<Led value={clock} label={m.hero.clockTime(clock)} red={!open} size="small" class="w-[5em] border-night-border text-base whitespace-nowrap no-js:hidden" />
					<span class="sr-only no-js:not-sr-only">{m.hero.hours}</span><span class="sr-only"> {i18n.m.newTab}</span>
				</a>
			</div>
			<nav class="grow md:grow-0" aria-label={m.links.label}>
				<ul class="m-0 flex list-none flex-wrap items-center justify-around gap-x-2 p-0 md:gap-x-5 lg:gap-x-8">
					{#each stripLinks as link (link.href)}
						<li><a href={link.href} target="_blank" rel="external noopener" class={stripLink}><Icon icon={link.icon} class="size-5" /><span class="max-lg:sr-only">{link.label}</span><span class="sr-only"> {i18n.m.newTab}</span></a></li>
					{/each}
				</ul>
			</nav>
		</div>
	</div>
</section>

<section id="workshop" class="py-16 md:pb-24" aria-labelledby="about-title">
	<div class={pageContainer({ width: 'home', class: 'grid items-start gap-8 md:grid-cols-2 md:gap-12 lg:gap-20' })}>
		<div>
			<h2 id="about-title" class={sectionTitle}>{m.about.title}</h2>
			<Separator class={headingTrace} />
			<div class="grid gap-6">
				<p class={leadText}>{m.about.body2}</p>
				<dl class="m-0 grid w-full gap-y-4">
					{#each m.about.facts as fact (fact.term)}
						<div class="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 lg:grid-cols-[7rem_minmax(0,1fr)]">
							<dt class="text-sm text-muted-foreground">{fact.term}</dt>
							<dd class="m-0">
								{#if fact.chips}
									<!-- Two names read faster as two tags than as a sentence. -->
									<ul class="m-0 flex list-none flex-wrap gap-2 p-0">
										{#each fact.chips as chip (chip)}
											<li>
												{#if ASSOCIATION_SITES[chip]}
													<Badge variant="outline" href={ASSOCIATION_SITES[chip]} target="_blank" rel="external noopener" class="min-h-11 h-auto px-2 py-1 font-normal text-foreground no-underline hover:bg-muted">{chip}<span class="sr-only"> {i18n.m.newTab}</span></Badge>
												{:else}
													<Badge variant="outline" class="min-h-11 h-auto px-2 py-1 font-normal text-foreground">{chip}</Badge>
												{/if}
											</li>
										{/each}
									</ul>
								{:else}
									{fact.value}
								{/if}
							</dd>
						</div>
					{/each}
				</dl>
			</div>
		</div>
		<img class="aspect-[3/2] w-full rounded-xl object-cover object-[50%_30%]"
			srcset={photoSrcset('workshop')} sizes="(min-width: 80rem) 36rem, (min-width: 48rem) 46vw, 100vw" src="/photos/workshop-1280.webp" width="5425" height="3876"
			alt={m.photos.workshop} loading="lazy" decoding="async" />
	</div>
</section>

<section id="equipment" class="scroll-mt-8 pb-16 md:pb-24" aria-labelledby="gear-title">
	<div class={homeWidth}>
		<h2 id="gear-title" class={sectionTitle}>{m.facilities.title}</h2>
		<Separator class={headingTrace} />
		<div class="grid gap-12 md:grid-cols-2 lg:gap-20">
			<div class="grid min-w-0 content-start gap-6">
				<div class="grid content-start gap-5">
					<h3 class={panelTitle}>{m.facilities.gearTitle}</h3>
					<ul class={panelList}>
						{#each m.facilities.gear as item, idx (item)}
							<li>{#if idx > 0}<Separator />{/if}<span class={panelItem}><span class={panelMarker} aria-hidden="true"></span>{item}</span></li>
						{/each}
					</ul>
				</div>
				<div bind:this={printerStage} class={modelStage}>
					{#if showModels}
						<model-viewer id="home-printer" class="block size-full [&::part(default-progress-bar)]:hidden" src={printerSrc} poster="/models/bambu-p2s.webp" alt={m.facilities.printerAlt} loading="lazy" camera-orbit="{PRINTER_START.azimuth}deg {PRINTER_START.polar}deg 1.4m" exposure="1" shadow-intensity="0.6" shadow-softness="1"></model-viewer>
					{:else}
						<img class="size-full object-contain" src="/models/bambu-p2s.webp" alt={m.facilities.printerAlt} width="1100" height="1100" loading="lazy" decoding="async" />
					{/if}
				</div>
			</div>
			<div class="grid min-w-0 content-start gap-6">
				<div class="grid content-start gap-5">
					<h3 class={panelTitle}>{m.facilities.eventsTitle}</h3>
					<ul class={panelList}>
						{#each m.facilities.events as item, idx (item)}
							<li>{#if idx > 0}<Separator />{/if}<span class={panelItem}><span class={panelMarker} aria-hidden="true"></span>{item}</span></li>
						{/each}
					</ul>
				</div>
				<div bind:this={solderingStage} class={modelStage}>
					{#if showModels && !solderingFailed}
						<model-viewer id="home-soldering" class="block size-full [&::part(default-progress-bar)]:hidden" src={solderingSrc} poster="/models/soldering-station.webp" alt={m.facilities.solderingAlt} loading="lazy" animation-name="Soldering" camera-orbit="20deg 62deg 1.0m" camera-target="0.03m 0.115m 0m" exposure="1" shadow-intensity="0.6" shadow-softness="1" onerror={() => solderingFailed = true}></model-viewer>
					{:else}
						<img class="size-full object-contain" src="/models/soldering-station.webp" alt={m.facilities.solderingAlt} width="1100" height="1100" loading="lazy" decoding="async" />
					{/if}
				</div>
			</div>
		</div>
	</div>
</section>

<div class="scheme-night bg-night">
	<div class={pageContainer({ width: 'home', class: 'grid items-center gap-6 py-12 md:grid-cols-2 md:gap-12 md:py-8 lg:gap-20' })}>
		<!-- Rounded WebP dimensions vary slightly. Keep the shelf below fixed as the photo loads. -->
		<img class="block aspect-[5483/4090] w-full object-contain mask-x-from-85% mask-y-from-85% scroll-motion:power-on"
			srcset={photoSrcset('bench')} sizes="(min-width: 80rem) 36rem, (min-width: 48rem) 46vw, 100vw" src="/photos/bench-1280.webp" width="5483" height="4090"
			alt={m.photos.bench} loading="lazy" decoding="async" />
		<figure class="m-0">
			<Icon icon={QuotesIcon} weight="fill" class="mb-4 size-10 text-night-accent" />
			<blockquote class="m-0"><p class="text-[clamp(1.5rem,1rem+1.5vw,2.5rem)] leading-tight tracking-tight">{m.about.quote}</p></blockquote>
			<figcaption class="mt-5 text-sm text-muted-foreground">{m.about.quoteBy}</figcaption>
		</figure>
	</div>
</div>

<section id="shelf" class="border-y py-16 md:py-24" aria-labelledby="shelf-title">
	<div class={homeWidth}>
		<div class="grid items-center gap-8 md:grid-cols-2 lg:gap-20">
			<div class="grid justify-items-start">
				<h2 id="shelf-title" class={sectionTitle}>{m.shelf.title}</h2>
				<Separator class={headingTrace} />
				<p class="{leadText} mb-6">{m.shelf.body1}</p>
				{#if data.salesOpen}
				<Card.Root class="grid w-full max-w-sm min-w-0 gap-4 p-5 md:p-6">
					<form class="code-form" action={i18n.href('/p')} method="get" onsubmit={openCode}>
						<Field.Field>
							<Field.Label for="part-code">{m.find.codeLabel}</Field.Label>
							<div class="grid grid-cols-2 items-center gap-3">
								<Input
									id="part-code"
									class="font-mono uppercase"
									name="code"
									type="text"
									inputmode="text"
									enterkeyhint="go"
									bind:value={code}
									autocomplete="off"
									autocapitalize="characters"
									spellcheck="false"
									placeholder="RES-00026"
									pattern="[A-Za-z0-9][A-Za-z0-9\-]{'{'}0,39}"
									title={m.find.codeHint}
									required
								/>
								<Button variant="default" class="w-full" type="submit">{m.find.codeSubmit}</Button>
							</div>
						</Field.Field>
					</form>
					<div class="grid gap-3">
						<Dialog.Root bind:open={shelfOpen} onOpenChange={(open) => { if (open) shelfMounted = true; }}>
							<Dialog.Trigger>
								{#snippet child({ props })}<Button {...props} variant="outline" class="no-js:hidden w-full"><Icon icon={MapTrifoldIcon} /><span class="min-w-0">{m.find.shelfOpen}</span></Button>{/snippet}
							</Dialog.Trigger>
							{#if shelfMounted}
								<Dialog.Content variant="sheet" forceMount preventScroll={false} aria-describedby={undefined}
									class={['shelf-picker data-closed:hidden', shelfPickerSheet]}>
									<Dialog.Header layout="bar">
										<Dialog.Title id="home-shelf-title">{m.find.shelfTitle}</Dialog.Title>
										<Dialog.Close>
											{#snippet child({ props })}<Button {...props} variant="ghost" size="icon" class="shrink-0" aria-label={m.find.shelfClose}><Icon icon={XIcon} /></Button>{/snippet}
										</Dialog.Close>
									</Dialog.Header>
									<!-- svelte-ignore a11y_no_noninteractive_tabindex (Named scroll region supports native keyboard scrolling.) -->
									<div bind:this={shelfBody} class={["shelf-picker-body", sheetBody]} role="region" aria-labelledby="home-shelf-title" tabindex="0">
										<!-- Loaded on first open: the picker is most of this page's own script. -->
										{#await import('#lib/ShelfMap.svelte') then { default: ShelfMap }}<ShelfMap config={data.convex} labelledby="home-shelf-title" onreveal={shelfOpen ? revealShelfSection : undefined} />{/await}
									</div>
								</Dialog.Content>
							{/if}
						</Dialog.Root>
					</div>
					<noscript><p class="text-sm text-muted-foreground">{i18n.m.shelfMap.noJavascript}</p></noscript>
				</Card.Root>
				{/if}
			</div>
			<figure class="relative m-0 w-full max-w-60 justify-self-center p-4 md:max-w-64">
				<Brackets class="text-muted-foreground" />
				<img class="h-auto w-full" src={`/labels/home-${i18n.locale}.svg`} width="45" height="45.6823" loading="lazy"
					alt={`${m.shelf.labelIntro} RES-00026. ${m.shelf.labelName}`} />
			</figure>
		</div>
		<div class="scheme-night mt-12 grid rounded-xl bg-night lg:grid-cols-2">
			<img class="aspect-[4/3] w-full rounded-t-xl object-cover lg:h-full lg:rounded-l-xl lg:rounded-tr-none"
				srcset={photoSrcset('drawers')} sizes="(min-width: 80rem) 38rem, (min-width: 64rem) 48vw, 100vw" src="/photos/drawers-1280.webp" width="3418" height="2757"
				alt={m.photos.drawers} loading="lazy" decoding="async" />
			<ol class="m-0 grid list-none content-center px-5 py-2 lg:px-10 lg:py-6">
				{#each m.shelf.steps as step, idx (step.n)}
					<li>
						{#if idx > 0}<Separator />{/if}
						<Item.Root variant="row" class="items-start gap-5 py-5">
							<Item.Media class="self-start"><Led value={String(step.n)} label={m.shelf.stepLabel(step.n)} size="step" /></Item.Media>
							<Item.Content class="min-w-0 gap-2">
								<Item.Title><h3 class={stepTitle}>{step.title}</h3></Item.Title>
								<Item.Description class="text-base">{step.text}</Item.Description>
							</Item.Content>
						</Item.Root>
					</li>
				{/each}
			</ol>
		</div>
	</div>
</section>

<section class="py-16 md:py-24" aria-labelledby="story-title">
	<div class={pageContainer({ width: 'home', class: 'grid items-center gap-8 md:grid-cols-2 md:gap-12 lg:gap-20' })}>
		<div>
			<h2 id="story-title" class={sectionTitle}>{m.about.storyTitle}</h2>
			<Separator class={headingTrace} />
			<ol class="m-0 grid list-none gap-6 border-l-2 border-border p-0 pl-6">
				{#each m.about.story as step (step)}
					<li class={timelineStep}>{step}</li>
				{/each}
				<!-- The visible word is decoration; the cell's label reads the whole step. -->
				<li class="{timelineStep} flex flex-wrap items-center gap-3">
					<Led value={m.about.openedLed} label={m.about.opened} size="small" /><span aria-hidden="true">{m.about.openedStep}</span>
				</li>
			</ol>
			<a class="mt-5 inline-flex min-h-11 items-center" href={ARTICLE} target="_blank" rel="external noopener">{m.about.sourceText}<span class="sr-only"> {i18n.m.newTab}</span></a>
		</div>
		<img class="aspect-[3/2] w-full rounded-xl object-cover object-top md:order-first"
			srcset={photoSrcset('storefront')} sizes="(min-width: 80rem) 36rem, (min-width: 48rem) 46vw, 100vw" src="/photos/storefront-1280.webp" width="4066" height="3100"
			alt={m.photos.storefront} loading="lazy" decoding="async" />
	</div>
</section>

<section class="pb-16 md:pb-24" aria-labelledby="voices-title">
	<div class={homeWidth}>
		<h2 id="voices-title" class={sectionTitle}>{m.voices.title}</h2>
		<Separator class={headingTrace} />
		<div class="grid gap-12 md:grid-cols-2 lg:gap-20">
			{#each m.voices.quotes as quote (quote.by)}
				<figure class="m-0 grid content-start gap-5">
					<Icon icon={QuotesIcon} weight="fill" class="size-9 text-primary" />
					<blockquote class="m-0"><p class="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] leading-snug font-light tracking-tight">{quote.text}</p></blockquote>
					<figcaption class="grid justify-items-start gap-3">
						<span class="text-sm text-muted-foreground">{quote.by}</span>
						<ul class="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={m.voices.tagsLabel}>
							{#each quote.tags as tag (tag)}
								<li><Badge variant="outline" class="h-auto px-2 py-1 font-normal text-foreground">{tag}</Badge></li>
							{/each}
						</ul>
					</figcaption>
				</figure>
			{/each}
		</div>
	</div>
</section>

<section id="join" class="scroll-mt-8 pb-16 md:pb-24" aria-labelledby="who-title">
	<div class={homeWidth}>
		<h2 id="who-title" class={sectionTitle}>{m.who.title}</h2>
		<Separator class={headingTrace} />
		<!-- Who, then the clock footnote, beside the Discord card from 48rem; phones end on the invite. -->
		<div class="grid items-start gap-12 md:grid-cols-2 lg:gap-20">
			<div class="grid content-start gap-12">
				{#each m.who.groups as group (group.title)}
					<div class="grid content-start gap-3">
						<h3 class={stepTitle}>{group.title}</h3>
						<!-- The association name is the same in both locales, so it is linked in place. -->
						<p class="text-muted-foreground">{#each group.text.split('The Resistance') as part, i (i)}{#if i}<a href={THE_RESISTANCE} target="_blank" rel="external noopener">The Resistance<span class="sr-only"> {i18n.m.newTab}</span></a>{/if}{part}{/each}</p>
					</div>
				{/each}
				<p class="max-w-[var(--measure)] text-muted-foreground">{m.who.hours} <a href={m.hero.hoursSource} target="_blank" rel="external noopener">{m.hero.hours}<span class="sr-only"> {i18n.m.newTab}</span></a>.</p>
			</div>
			<Card.Root bind:ref={discordCard} class="grid min-w-0 grid-cols-1 gap-4 p-5 md:p-6">
				<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
					<h3 class={stepTitle}>{m.who.discord.title}</h3>
					<div bind:this={discordStatus} tabindex="-1" class="flex flex-wrap items-center gap-3 outline-none no-js:hidden">
						{#if discord === undefined}
							<span class="text-sm text-muted-foreground">{m.who.discord.loading}</span>
						{:else if discord === null}
							<Alert.Message role="alert" appearance="inline" variant="destructive">{m.who.discord.unavailable}</Alert.Message>
							<Button variant="outline" size="sm" onclick={() => loadDiscord(true)}>{m.who.discord.retry}</Button>
						{:else}
							<StateBadge tone="success">{m.who.discord.online(discord.online)}</StateBadge>
						{/if}
					</div>
				</div>
				<p class="text-muted-foreground">{m.who.discord.text}</p>
				{#if discord}
					<ul class="m-0 flex w-full list-none flex-wrap gap-2 p-0" aria-label={m.who.discord.online(discord.online)}>
						{#each discord.members as member, index (index)}
							<li class="inline-flex max-w-full min-w-0 items-center gap-2 rounded-sm bg-muted py-1 pr-3 pl-1 text-sm">
								<span class="relative shrink-0">
									{#if member.avatar}<img class="size-6 rounded-full" src={member.avatar} alt="" width="24" height="24" loading="lazy" decoding="async" />{:else}<DiscordLogo class="size-6 p-1" />{/if}
									<svg class={['absolute -right-1 -bottom-1 size-3.5 rounded-full bg-muted p-0.5', discordStatusColor[member.status]]} viewBox="0 0 10 10" stroke="none" aria-hidden="true" focusable="false">
										<circle cx="5" cy="5" r="5" fill="currentColor" />
										{#if member.status === 'idle'}<circle cx="2.5" cy="2.5" r="3.5" class="fill-muted" />{:else if member.status === 'dnd'}<rect x="2" y="4" width="6" height="2" rx="1" class="fill-muted" />{/if}
									</svg>
								</span>
								<span class="relative truncate">{member.name}<span class="sr-only">, {m.who.discord.status[member.status]}</span></span>
							</li>
						{/each}
						{#if discord.online > discord.members.length}
							<li class="inline-flex items-center px-2 text-sm text-muted-foreground">{m.who.discord.more(discord.online - discord.members.length)}</li>
						{/if}
					</ul>
				{/if}
				<Button class="justify-self-start" href={DISCORD_INVITE} target="_blank" rel="external noopener"><DiscordLogo />{m.who.discord.join}<span class="sr-only"> {i18n.m.newTab}</span></Button>
			</Card.Root>
		</div>
	</div>
</section>
