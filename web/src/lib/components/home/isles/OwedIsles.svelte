<script lang="ts">
	// What is owed at the month the sun is in, in stone (MA-497, 3a): how many loans are left and when the last goes. A
	// press opens every loan over the page.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { loansTold, oweTitle } from './sky.ts';

	let { choice, slim, onopen }: { choice: HomeChoice; slim: boolean; onopen: () => void } = $props();
	/** An amount in lakhs or crores needs the room the drawn stones have. */
	const long = $derived(choice.page.months.some((m) => Math.abs(Number(m.owed.amount)) >= 1e6));
</script>

{#if choice.page.loans.length > 0}
	<section class="hi-sec hi-owed" class:long class:slim aria-label="What is owed">
		<button type="button" aria-haspopup="dialog" data-testid={TestIDs.homeLoans} onclick={onopen}>
			<i aria-hidden="true"><u></u><u></u><u></u></i>
			<span class="hi-nm">{oweTitle(choice.page)}</span>
			<b><Amount fig={choice.month.owed} /></b>
			<span class="hi-no">{loansTold(choice.page.loans, choice.at)}</span>
			<ChevronRight class="lc" aria-hidden="true" />
		</button>
	</section>
{/if}
