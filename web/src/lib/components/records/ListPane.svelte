<script lang="ts">
	// The records under their kinds (MA-217, MA-214; MA-381 board Web v5 · Lists 1a, 7 The smallest household): with 12
	// records or fewer no kind folds away: each kind's head with its count and total, then its rows, each a link to its
	// own address; a kind past five shows three and opens the rest over the page (MA-465,
	// KindRows.svelte). A card in the page's own flow: it never
	// scrolls on its own. Keys: the arrows move between records, Enter opens one, Escape goes back to the summary.
	// MA-491 (2a): kept to a word from a record's tag, the focus goes to that word in the key, as in the list by kind.
	import { flushSync, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { KEY_STOPS, bringIn, stepTo } from './keys.ts';
	import KindRows from './KindRows.svelte';
	import Money from './Money.svelte';
	import { arrive } from './tags/arrive.ts';
	import { hides } from './tags/keep.ts';
	import { tagsIfAny } from './tags/view.svelte.ts';

	let {
		groups,
		base,
		label,
		asked,
		head,
		foot
	}: {
		groups: readonly ListGroup[];
		base: '/assets' | '/debts';
		label: string;
		/** The kind the page's address names. */
		asked?: string | undefined;
		head?: Snippet;
		foot?: Snippet;
	} = $props();

	let pane: HTMLElement | undefined = $state();

	const tags = tagsIfAny();
	$effect(() =>
		tags?.taken((choice, turn, from) => {
			// drawn first: a pop-up still open would take the focus back
			flushSync(turn);
			arrive(pane, from, choice);
		})
	);

	let named: string | undefined;
	$effect(() => {
		const g = groups.find((x) => x.id === asked);
		if (asked === named) return;
		if (hides(tags?.chosen, groups, asked)) {
			// after this effect: the change is drawn at once, which an effect may not ask for
			queueMicrotask(() => tags?.pick(undefined));
			return;
		}
		if (asked !== undefined && !g) return;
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
		<KindRows group={g} {base} asked={asked === g.id} />
	{/each}
	{@render foot?.()}
</nav>
