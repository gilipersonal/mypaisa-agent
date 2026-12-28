<script lang="ts">
	// Words the api wrote that may carry an amount or a number of shares ("220 shares × ₹1,420.00"), in a line on an asset's
	// page (MA-489): with amounts hidden both go, for a price is public and the two together are the value.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { saidParts } from '#lib/privacy/mask.ts';

	let { text }: { text: string } = $props();
	const privacy = usePrivacy();
</script>

{#each saidParts(text, privacy.on) as p, i (i)}{#if p.hidden}<span role="img" aria-label="hidden">
			{p.text}
		</span>{:else}{p.text}{/if}{/each}
