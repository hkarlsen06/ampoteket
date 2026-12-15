<script lang="ts">
	import type { ChartConfig } from "./chart-utils.js";

	let { id, config }: { id: string; config: ChartConfig } = $props();

	const colors = $derived(Object.entries(config)
		.filter(([, item]) => item.color)
		.map(([key, item]) => `--color-${key}: ${item.color};`)
		.join("\n"));
</script>

{#if colors}
	<svelte:element this={"style"}>{`[data-chart="${id}"] { ${colors} }`}</svelte:element>
{/if}
