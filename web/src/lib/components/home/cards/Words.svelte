<script lang="ts">
	// Words with amounts in them, on Home's month and what-moved cards (MA-95): each amount through `figText`, so Hide
	// amounts shows the fixed mask and a screen reader hears "hidden", never the figure.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Said } from '#lib/wealth/forecast.ts';
	import { figText } from './text.ts';

	let { parts }: { parts: Said[] } = $props();
	const privacy = usePrivacy();
</script>

{#each parts as part, n (n)}{#if part.fig}{#if privacy.on}<span role="img" aria-label="hidden">
				{figText(part.fig, true)}
			</span>{:else}{figText(part.fig, false)}{/if}{:else}{part.text}{/if}{/each}
