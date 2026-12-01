<script lang="ts">
	// One amount on the Assets and Debts pages (MA-217, MA-214), formatted at the door from its decimal string. With
	// amounts hidden it is a block at the figure's own width, as the boards draw it, and a screen reader hears "hidden";
	// the words after it ("a year") stay.
	import { formatMoney } from '#lib/formatting/money.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Fig } from '#lib/wealth/overview.ts';

	let { fig, exact = false }: { fig: Fig; exact?: boolean } = $props();
	const privacy = usePrivacy();
	const body = $derived(`${fig.pre ?? ''}${formatMoney(fig.amount, fig.currency, { whole: !exact })}`);
</script>

{#if privacy.on}<span class="mp-mask mblk" style:width="{body.length * 0.62}em" role="img" aria-label="hidden"
	></span>{fig.post ?? ''}{:else}{body}{fig.post ?? ''}{/if}
