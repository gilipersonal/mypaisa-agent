<script lang="ts">
	// A page's headline figure, counted up once when it is first shown (MA-390 1c, t9). The real figure is always in the
	// page, so it holds its width and a screen reader reads only it; while it counts it is clear and the frames show
	// over it, aria-hidden. It lands at once under Reduce Motion, and never counts while amounts are hidden.
	import { onMount, untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import type { Decimal } from '#lib/formatting/money.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { browserCountEnv, counts, runCount } from './count.ts';

	let {
		fig,
		count = true,
		align = 'start'
	}: {
		fig: Fig;
		/** Count on this first show; false where the page has already counted it once. */
		count?: boolean;
		/** Which edge the counting frames keep: the start for a figure that reads from the left, the end for one in a
		 * right-aligned column. */
		align?: 'start' | 'end';
	} = $props();

	const privacy = usePrivacy();
	let frame = $state<Decimal | undefined>();

	onMount(() => {
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const wanted = untrack(() => count);
		if (!counts(wanted, privacy.on, reduced)) return;
		const target = untrack(() => fig.amount);
		return runCount(
			target,
			(f) => (frame = f),
			() => (frame = undefined),
			browserCountEnv()
		);
	});

	const shown = $derived(
		frame === undefined || privacy.on
			? undefined
			: `${fig.pre ?? ''}${maskedMoney(frame, fig.currency, false, { whole: true })}${fig.post ?? ''}`
	);
</script>

<span class="mp-count {align}" class:on={shown !== undefined}>
	<span class="mp-count-end"><Amount {fig} /></span>{#if shown !== undefined}<span
			class="mp-count-now"
			aria-hidden="true"
		>
			{shown}
		</span>{/if}
</span>
