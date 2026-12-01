<script lang="ts">
	// One amount on the Admin center: Claude's in dollars, AWS's in pounds. With Hide amounts on it is the mask as Home
	// draws it, $•••• or £••••, the figure and its length hidden (MA-95), and a screen reader hears "hidden"
	// (decision-admin.md: shares and meters stay).
	import type { Amt } from '#lib/api/admin.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { money } from './rich.ts';

	let { amt }: { amt: Amt } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on}<span class="ad-num" role="img" aria-label="hidden">
		{maskedMoney(amt.amount, amt.currency, true)}
	</span>{:else}<span class="ad-num">
		{money(amt)}
	</span>{/if}
