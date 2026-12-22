<script lang="ts">
	// An amount in short, where a bar has room for no more (MA-469): "£181.8k", "₹12.4 lakh", masked as any other. It is
	// for looking at: the figure in full is in the picture's reading.
	import { formatMoney } from '#lib/formatting/money.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Fig } from '#lib/wealth/overview.ts';

	let { fig }: { fig: Fig } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on}<span role="img" aria-label="hidden">
		{maskedMoney(fig.amount, fig.currency, true)}
	</span>{:else}{formatMoney(fig.amount, fig.currency, { compact: true })}{/if}
