<script lang="ts">
	// Home's five cards under the panel (MA-477, the pick 1a). The first two follow the month; the three about what is
	// owned stand at today's values and follow the part picked. A card with nothing to say is not there, and the grid
	// closes up (home-cards.css).
	import { partName } from './cards.ts';
	import { ALL, type HomeChoice } from './choice.svelte.ts';
	import LargestCard from './LargestCard.svelte';
	import LoansCard from './LoansCard.svelte';
	import OwnCard from './OwnCard.svelte';
	import PayoutsCard from './PayoutsCard.svelte';
	import WhoseCard from './WhoseCard.svelte';

	let { choice }: { choice: HomeChoice } = $props();
	const loans = $derived(choice.page.loans.length > 0);
	const payouts = $derived(choice.page.payouts);
	const whole = $derived(choice.page.picks[0]);
	const part = $derived(choice.part);

	/** Said when a part is picked or let go; nothing until one has been. */
	let heard = $state('');
	let was: string = ALL;
	$effect(() => {
		const id = part?.id ?? ALL;
		if (id === was || !whole) return;
		was = id;
		const name = partName(whole, id);
		heard = name ? `What is owned shows ${name} only` : 'What is owned shows everything';
	});
</script>

<div class="hm-cards">
	<div class="hm-grid" class:hm-g0={!loans && payouts} class:hm-g1={!payouts}>
		{#if loans}<LoansCard {choice} />{/if}
		{#if payouts}<PayoutsCard {choice} {payouts} />{/if}
		{#if whole && part}
			<OwnCard {choice} {whole} {part} />
			<WhoseCard {choice} {whole} {part} />
			<LargestCard {choice} {part} />
		{/if}
	</div>
	<p class="sr-only" role="status">{heard}</p>
</div>
