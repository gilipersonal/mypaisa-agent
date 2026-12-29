<script lang="ts">
	// What is in front (MA-497, 3a), in one line: the island's name, how much it is, how many records stand on it and what
	// part of everything it is. It is the way into it, in Assets.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import type { Isle, IslesOf } from '#lib/wealth/isles.ts';

	let {
		id,
		isle,
		wide,
		part,
		pick,
		onopen
	}: {
		/** What the picker's tabs fill. */
		id: string;
		isle: Isle;
		wide: boolean;
		/** A member's or a country's part of the islands, and the page's own words for it. */
		part: IslesOf | undefined;
		pick: HomePick | undefined;
		onopen: (e: MouseEvent, isle: Isle) => void;
	} = $props();

	const mine = $derived(part?.kinds.find((k) => k.id === isle.id));
	const slice = $derived(pick?.own.kinds.find((k) => k.id === `kind:${isle.id}`));
	const fig = $derived(part ? (mine?.fig ?? { ...isle.fig, amount: '0' }) : isle.fig);
	/** What part of everything it is, in two halves: where the line is short, what it is a part of is left out whole. */
	const said = $derived.by(() => {
		if (!part) {
			const [pct = '', ...of] = isle.pct.split(' ');
			return { pct: wide || !isle.count ? pct : `${isle.count}, ${pct}`, of: of.join(' ') };
		}
		const title = pick?.own.title ?? '';
		return mine
			? { pct: slice?.pct ?? '', of: `of ${title.charAt(0).toLowerCase()}${title.slice(1)}` }
			: { pct: 'Nothing here', of: '' };
	});
	/** Beside an amount in lakhs or crores the change is a percentage, so that the words on its line are whole. */
	const long = $derived(Math.abs(Number(fig.amount)) >= 1e6);
	const change = $derived(part ? undefined : isle.changes[0]);
</script>

<div {id} role="tabpanel" aria-label={isle.label}>
	<a
		class="hi-front isl-{isle.tone}"
		href={resolve(isle.href)}
		data-testid={TestIDs.homeFront}
		onclick={(e) => {
			onopen(e, isle);
		}}
	>
		<span class="hi-nm">{isle.label}</span>
		<b><Amount {fig} /></b>
		<span class="hi-l2">
			<span class="hi-no"><span>{said.pct}</span> <span>{said.of}</span></span>
			{#if change}<Lit {change} plain lead={long ? 'pct' : 'fig'} />{/if}
		</span>
		<ChevronRight class="lc" aria-hidden="true" />
		<span class="sr-only">Open {isle.label} in Assets</span>
	</a>
</div>
