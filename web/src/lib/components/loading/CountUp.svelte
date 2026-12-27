<script lang="ts">
	// A page's headline figure, counted up once when it is first shown (MA-390 1c, t9): the one component every page counts
	// with (MA-391). The real figure is always in the page and is all a screen reader reads; while it counts, the frames
	// stand in its place, aria-hidden. It lands at once under Reduce Motion and when it is put in another currency, and
	// never counts while amounts are hidden, by the reader or by a document masked for a viewer.
	import type { Snippet } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { PACE, type CountPace } from './count.ts';
	import { countOnce } from './counting.svelte.ts';

	let {
		fig,
		count = true,
		pace = PACE,
		hold,
		children
	}: {
		fig: Fig;
		/** Count on this first show; false where the page has already counted it once. */
		count?: boolean;
		pace?: CountPace;
		/** Keep the real figure's room while it counts, the frames at this edge of it, so what is beside it stands still;
		 * without it the room grows with the digits. */
		hold?: 'start' | 'end';
		/** The real figure, where the page draws it another way than `Amount`. */
		children?: Snippet;
	} = $props();

	const privacy = usePrivacy();
	const counting = countOnce(() => ({ fig, count, hidden: privacy.on, pace }));
	const shown = $derived(
		counting.frame === undefined || privacy.on
			? undefined
			: `${fig.pre ?? ''}${maskedMoney(counting.frame, fig.currency, false, { whole: true })}${fig.post ?? ''}`
	);
</script>

<span class="mp-count {hold ?? 'flows'}" class:on={shown !== undefined}>
	<span class="mp-count-end" class:sr-only={shown !== undefined && hold === undefined}>
		{#if children}{@render children()}{:else}<Amount {fig} />{/if}
	</span>{#if shown !== undefined}<span class="mp-count-now" aria-hidden="true">
			{shown}
		</span>{/if}
</span>
