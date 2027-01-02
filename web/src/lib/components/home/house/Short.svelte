<script lang="ts">
	// An amount where there is little room (MA-504): whole while it is short, else in short, "₹7.22 Cr", and a
	// screen reader hears it whole.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { brief, lengthOf } from '../month/panel.ts';

	let { fig, most = 9 }: { fig: Fig; most?: number } = $props();
	const privacy = usePrivacy();
	const long = $derived(!privacy.on && lengthOf(fig, false) > most);
</script>

{#if long}<span aria-hidden="true">{brief(fig.amount, fig.currency)}</span><span class="sr-only">
		<Amount {fig} />
	</span>{:else}<Amount {fig} />{/if}
