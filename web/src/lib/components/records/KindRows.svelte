<script lang="ts">
	// A kind's rows on Assets and Debts (MA-465, the pick 1a): five or fewer whole; past five its three largest,
	// then one line for the rest, so the figures still add up, and "Show all 34
	// deposits", which opens them over the page. The kind's own address opens it too, and closing it goes back to the
	// page's.
	// MA-484 (2a): in the list of kinds each row has under it the piece of the kind's bar it stands for, and the rest line
	// the last of them; with none to show it is drawn as it was.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { pieceTone, type Pieces } from './kind-pieces.ts';
	import KindList from './KindList.svelte';
	import KindPiece from './KindPiece.svelte';
	import { kindName } from './kinds.ts';
	import Money from './Money.svelte';
	import RecordRow from './RecordRow.svelte';

	let {
		group,
		base,
		asked = false,
		pieces
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		/** The page is at this kind's address. */
		asked?: boolean;
		/** The pieces its bar goes off in (MA-484). */
		pieces?: Pieces | undefined;
	} = $props();

	const rows = $derived(group.rows.slice(0, keptCount(group.rows.length)));
	const rest = $derived(group.rest);
	const tone = $derived(pieceTone(group));

	let open = $state(false);
	let was = false;
	$effect(() => {
		if (asked === was) return;
		was = asked;
		if (asked) open = true;
	});
</script>

{#each rows as r, i (r.id)}
	{#if pieces}
		{@const piece = pieces.rows[r.id]}
		<div class="kp-row">
			<RecordRow row={r} {base} />
			{#if piece}<KindPiece {piece} {tone} />{/if}
		</div>
	{:else}
		<RecordRow row={r} {base} style="--i: {String(i)}" />
	{/if}
{/each}
{#if group.all}
	<div class="l5-more">
		{#if pieces?.rest}<KindPiece piece={pieces.rest} {tone} />{/if}
		{#if rest}
			<span class="mp-foot mp-ink2" data-testid={TestIDs.listRest}>{rest.label}&nbsp;· <Money fig={rest.total} /></span>
		{/if}
		<Popup
			label={group.all.label}
			title={kindName(group)}
			testid={TestIDs.listShowAll}
			bind:open
			onShut={() => {
				if (asked) void goto(resolve(base), { replace: true, reset: false });
			}}
		>
			{#snippet children(shut)}
				<KindList {group} {base} onClose={shut} onFollow={() => (open = false)} />
			{/snippet}
		</Popup>
	</div>
{/if}
