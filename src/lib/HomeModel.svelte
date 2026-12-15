<script lang="ts">
	import { onMount } from 'svelte';
	import type { Attachment } from 'svelte/attachments';

	let { name, alt }: { name: 'bambu-p2s' | 'soldering-station'; alt: string } = $props();
	const printer = $derived(name === 'bambu-p2s');
	const poster = $derived(`/models/${name}.webp`);
	let stage: HTMLDivElement;
	let model = $state.raw<{ src: string; animate: Attachment<HTMLElement> }>();
	let failed = false;
	function release() {
		if (model) URL.revokeObjectURL(model.src);
		model = undefined;
	}
	function fallback() {
		failed = true;
		release();
	}

	onMount(() => {
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		const connection = (navigator as { connection?: EventTarget & { saveData?: boolean } }).connection;
		let visible = false;
		let pending: AbortController | undefined;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const disabled = () => motion.matches || connection?.saveData;
		const unload = () => {
			clearTimeout(timer);
			timer = undefined;
			pending?.abort();
			pending = undefined;
			release();
		};
		const start = async () => {
			timer = undefined;
			if (scrollY <= 0) return;
			const controller = new AbortController();
			pending = controller;
			const { signal } = controller;
			try {
				const { loadModel } = await import('#lib/home-models.js');
				if (signal.aborted) return;
				const { blob, animate } = await loadModel(name, signal);
				if (!signal.aborted) model = { src: URL.createObjectURL(blob), animate };
			} catch {
				if (!signal.aborted) fallback();
			} finally {
				if (pending === controller) pending = undefined;
			}
		};
		// Tall screens can show equipment at first paint. A short dwell filters
		// out jumps past the equipment without requiring a pause in scrolling.
		const schedule = () => {
			if (disabled()) return unload();
			if (model || failed) return;
			if (!visible || scrollY <= 0) return unload();
			if (!timer && !pending) timer = setTimeout(start, 120);
		};
		const observer = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			if (visible) window.addEventListener('scroll', schedule, { passive: true });
			else window.removeEventListener('scroll', schedule);
			schedule();
		});
		observer.observe(stage);
		motion.addEventListener('change', schedule);
		connection?.addEventListener?.('change', schedule);
		return () => {
			observer.disconnect();
			window.removeEventListener('scroll', schedule);
			motion.removeEventListener('change', schedule);
			connection?.removeEventListener?.('change', schedule);
			unload();
		};
	});
</script>

<div bind:this={stage} class="row-start-1 aspect-square w-full max-w-[24rem] justify-self-center">
	{#if model}
		<model-viewer
			id={printer ? 'home-printer' : 'home-soldering'}
			class="block size-full [&::part(default-progress-bar)]:hidden"
			src={model.src} {poster} {alt} loading="lazy"
			animation-name={printer ? undefined : 'Soldering'}
			camera-orbit={printer ? '30deg 62deg 1.4m' : '20deg 62deg 1.0m'}
			camera-target={printer ? undefined : '0.03m 0.115m 0m'}
			{@attach model.animate}
			onerror={fallback}
		></model-viewer>
	{:else}
		<img class="size-full object-contain" src={poster} {alt} width="1100" height="1100"
			loading="lazy" decoding="async" fetchpriority="low" />
	{/if}
</div>
