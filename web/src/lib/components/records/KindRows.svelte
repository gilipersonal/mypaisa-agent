<script lang="ts">
	// A kind's rows on Assets and Debts (MA-465, the pick 1a): five or fewer whole; past five its three largest,
	// then one line for the rest, so the figures still add up, and "Show all 34
	// deposits", which opens them over the page. The kind's own address opens it too, and closing it goes back to the
	// page's.
	// MA-484 (2a): in the list of kinds each row has under it the piece of the kind's bar it stands for, and the rest line
	// the last of them; with none to show it is drawn as it was.
	// MA-491 (2a): kept to a word it holds that word's records alone, its first three and then all of them over the page;
	// what the rest of those come to is not on record, so the rest line only counts them. In the smallest household's list
	// the group is already those records alone (`keptGroups`) and brings no Show all, so it is read the same way.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { pieceTone, type Pieces } from './kind-pieces.ts';
	import KindList from './KindList.svelte';
	import KindPiece from './KindPiece.svelte';
	import { kindName, kindNoun } from './kinds.ts';
	import Money from './Money.svelte';
	import RecordRow from './RecordRow.svelte';
	import type { Kept } from './tags/keep.ts';
	import { tagsIfAny } from './tags/view.svelte.ts';

	let {
		group,
		base,
		asked = false,
		pieces,
		kept
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		/** The page is at this kind's address. */
		asked?: boolean;
		/** The pieces its bar goes off in (MA-484). */
		pieces?: Pieces | undefined;
		/** Its records that carry the word the page is kept to (MA-491). */
		kept?: Kept | undefined;
	} = $props();

	const some = $derived(kept && !kept.whole ? kept.rows : group.all ? undefined : group.rows);
	const held = $derived(some ?? group.rows);
	const rows = $derived(held.slice(0, keptCount(held.length)));
	const rest = $derived(some ? undefined : group.rest);
	const more = $derived(some && some.length > rows.length ? some.length : undefined);
	const many = $derived(kindNoun(group).many);
	const all = $derived(some ? more && `Show all ${String(more)} ${many}` : group.all?.label);
	const tone = $derived(pieceTone(group));

	let open = $state(false);
	let was = false;
	$effect(() => {
		if (asked === was) return;
		was = asked;
		if (asked) open = true;
	});

	function shut() {
		if (asked) void goto(resolve(base), { replace: true, reset: false });
	}
	// A tag pressed in the open list keeps the page under it to its word: the list closes over it.
	const view = tagsIfAny();
	let word = view?.chosen;
	$effect(() => {
		if (view?.chosen === word) return;
		word = view?.chosen;
		if (!untrack(() => open)) return;
		open = false;
		shut();
	});
</script>

{#each rows as r, i (r.id)}
	{#if pieces}
		{@const piece = pieces.rows[r.id]}
		<div class="kp-row" data-line={r.id}>
			<RecordRow row={r} {base} />
			{#if piece}<KindPiece {piece} {tone} />{/if}
		</div>
	{:else}
		<RecordRow row={r} {base} style="--i: {String(i)}" line={r.id} />
	{/if}
{/each}
{#if all}
	<div class="l5-more" data-line="more">
		{#if pieces?.rest}<KindPiece piece={pieces.rest} {tone} />{/if}
		{#if rest}
			<span class="mp-foot mp-ink2" data-testid={TestIDs.listRest}>{rest.label}&nbsp;· <Money fig={rest.total} /></span>
		{:else if more}
			<span class="mp-foot mp-ink2" data-testid={TestIDs.listRest}>
				The other {String(more - rows.length)}
				{more - rows.length === 1 ? kindNoun(group).one : many}
			</span>
		{/if}
		<Popup label={all} title={kindName(group)} testid={TestIDs.listShowAll} bind:open onShut={shut}>
			{#snippet children(shut)}
				<KindList {group} {base} onClose={shut} onFollow={() => (open = false)} />
			{/snippet}
		</Popup>
	</div>
{/if}
