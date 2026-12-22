<script lang="ts">
	// The records under their kinds (MA-217, MA-214; MA-381 board Web v5 · Lists 1a, 7 The smallest household): with 12
	// records or fewer no kind folds away: each kind's head with its count and total, then its rows, each a link to its
	// own address with the chosen one marked; a kind past five shows three and opens the rest over the page (MA-465,
	// KindRows.svelte). A card in the page's own flow: it never
	// scrolls on its own. Keys: the arrows move between records, Enter opens one, Escape goes back to the summary.
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { KEY_STOPS, bringIn, stepTo } from './keys.ts';
	import KindRows from './KindRows.svelte';
	import Money from './Money.svelte';
	import OverviewRow from './OverviewRow.svelte';

	let {
		groups,
		chosen,
		overview = false,
		base,
		label,
		asked,
		head,
		foot
	}: {
		groups: readonly ListGroup[];
		chosen: string | undefined;
		/** Every investment together is the page open beside the list (MA-459). */
		overview?: boolean;
		base: '/assets' | '/debts';
		label: string;
		/** The kind the page's address names. */
		asked?: string | undefined;
		head?: Snippet;
		foot?: Snippet;
	} = $props();

	let pane: HTMLElement | undefined = $state();

	let named: string | undefined;
	$effect(() => {
		const g = groups.find((x) => x.id === asked);
		if (asked === named || (asked !== undefined && !g)) return;
		named = asked;
		if (g && !g.all) bringIn(() => pane?.querySelector(`[data-kind="${g.id}"]`));
	});

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			void goto(resolve(base));
			return;
		}
		const stops = [...(pane?.querySelectorAll<HTMLElement>(KEY_STOPS) ?? [])];
		const at = stops.indexOf(document.activeElement as HTMLElement);
		const to = at === -1 ? undefined : stepTo(event.key, at, stops.length);
		if (to === undefined) return;
		event.preventDefault();
		stops[to]?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav class="lp" aria-label={label} bind:this={pane} {onkeydown}>
	{@render head?.()}
	{#each groups as g (g.id)}
		<div class="kh" data-kind={g.id}>
			<span class="sw tone-{g.tone}" aria-hidden="true"></span>
			<h3 class="mp-over mp-ink2 m-0">{g.label}</h3>
			<span class="mp-foot mp-w6 mp-ink2"><Money fig={g.total} /></span>
		</div>
		{#if g.overview}<OverviewRow row={g.overview} on={overview} />{/if}
		<KindRows group={g} {base} {chosen} asked={asked === g.id} />
	{/each}
	{@render foot?.()}
</nav>
