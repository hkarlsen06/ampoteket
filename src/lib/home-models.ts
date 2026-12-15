import type { ModelViewerElement } from '@google/model-viewer';
import { createSolderingPointer } from '#lib/soldering-pointer.js';

// The module itself only loads once an individual stage is in view.
function hasWebGL() {
	const gl = document.createElement('canvas').getContext('webgl2');
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return !!gl;
}
const supported = hasWebGL();

async function unpack(name: string, signal: AbortSignal) {
	const response = await fetch(`/models/${name}.glb.gz`, { signal });
	if (!response.ok) throw new Error(`Model ${name}: HTTP ${response.status}`);
	// Some servers set Content-Encoding and the browser already unpacked the GLB.
	const blob = await response.blob();
	const [a, b] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
	if (a !== 0x1f || b !== 0x8b) return blob;
	return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
}

export async function loadModel(name: string, signal: AbortSignal) {
	if (!supported) throw new Error('WebGL unavailable');
	const [blob, { ModelViewerElement }] = await Promise.all([unpack(name, signal), import('@google/model-viewer')]);
	signal.throwIfAborted();
	// The pinned viewer uses Three's bundled Meshopt decoder after this script loads.
	ModelViewerElement.meshoptDecoderLocation = 'data:text/javascript,';
	return { blob, animate };
}

const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));

function animate(element: HTMLElement) {
	const viewer = element as ModelViewerElement;
	const printer = viewer.id === 'home-printer';
	let pointer: ReturnType<typeof createSolderingPointer> = null;
	let x = 0, y = 0, frame = 0;
	function update() {
		frame = 0;
		if (!viewer.loaded) return;
		const { top, height } = viewer.getBoundingClientRect();
		if (printer) {
			// Raised front-right to eye-level front-left, including the bounded mouse offset.
			const progress = clamp((innerHeight - top) / (innerHeight + height));
			const azimuth = clamp(30 - 55 * progress - x * 30, -25, 30);
			const polar = clamp(62 + 28 * progress - y * 15, 62, 90);
			const orbit = `${azimuth}deg ${polar}deg 1.4m`;
			if (viewer.getAttribute('camera-orbit') !== orbit) viewer.setAttribute('camera-orbit', orbit);
		} else {
			// Scrub from 110% to 35% viewport height. The exact duration wraps to frame zero.
			const progress = clamp((innerHeight * 1.1 - top - height / 2) / (innerHeight * .75));
			const time = progress * Math.max(0, viewer.duration - .000001);
			const seek = viewer.currentTime !== time;
			if (seek) viewer.currentTime = time;
			pointer?.update(x, y, progress, seek);
		}
	}
	const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
	const move = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		const box = viewer.getBoundingClientRect();
		x = clamp(2 * (event.clientX - box.left) / box.width - 1, -1, 1);
		y = clamp(2 * (event.clientY - box.top) / box.height - 1, -1, 1);
		queue();
	};
	const reset = () => { x = y = 0; queue(); };
	const loaded = () => {
		if (!printer) pointer = createSolderingPointer(viewer);
		queue();
	};
	const observer = new IntersectionObserver(([entry]) => {
		if (entry.isIntersecting) {
			window.addEventListener('scroll', queue, { passive: true });
			window.addEventListener('resize', queue);
			queue();
		} else {
			window.removeEventListener('scroll', queue);
			window.removeEventListener('resize', queue);
			reset();
		}
	});
	observer.observe(viewer);
	if (viewer.loaded) loaded();
	else viewer.addEventListener('load', loaded, { once: true });
	viewer.addEventListener('pointermove', move);
	viewer.addEventListener('pointerleave', reset);
	return () => {
		observer.disconnect();
		cancelAnimationFrame(frame);
		pointer?.dispose();
		window.removeEventListener('scroll', queue);
		window.removeEventListener('resize', queue);
		viewer.removeEventListener('load', loaded);
		viewer.removeEventListener('pointermove', move);
		viewer.removeEventListener('pointerleave', reset);
	};
}
