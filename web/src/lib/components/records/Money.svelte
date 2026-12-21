<script lang="ts">
	// One amount on the Assets and Debts pages (MA-217, MA-214), formatted at the door from its decimal string. With
	// amounts hidden it is the mask as Home draws it, its currency then the dots at one length (MA-95), and a screen
	// reader hears "hidden"; the words after it ("a year") stay. An amount the api sends with pence or paise shows them
	// (MA-450: an MIS payout of ₹5,018.75; a price or a NAV), and a whole one shows none.
	import { formatMoney } from '#lib/formatting/money.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Fig } from '#lib/wealth/overview.ts';

	let { fig, exact }: { fig: Fig; exact?: boolean } = $props();
	const privacy = usePrivacy();
	const places = $derived(exact ?? /\.\d*[1-9]/.test(fig.amount));
	const body = $derived(`${fig.pre ?? ''}${formatMoney(fig.amount, fig.currency, { whole: !places })}`);
	const mask = $derived(`${fig.pre ?? ''}${maskedMoney(fig.amount, fig.currency, true)}`);
</script>

{#if privacy.on}<span role="img" aria-label="hidden">{mask}</span>{fig.post ?? ''}{:else}{body}{fig.post ?? ''}{/if}
