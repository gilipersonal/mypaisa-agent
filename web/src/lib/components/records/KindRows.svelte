<script lang="ts">
	// A kind's rows on Assets and Debts (MA-465, the pick 1a): five or fewer whole; past five its three largest, the
	// record open beside the list among them, then one line for the rest, so the figures still add up, and "Show all 34
	// deposits", which opens them over the page. The kind's own address opens it too, and closing it goes back to the
	// page's.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { firstRows, keptCount } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import KindList from './KindList.svelte';
	import { kindName, restOf } from './kinds.ts';
	import Money from './Money.svelte';
	import RecordRow from './RecordRow.svelte';

	let {
		group,
		base,
		chosen,
		asked = false
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		chosen: string | undefined;
		/** The page is at this kind's address. */
		asked?: boolean;
	} = $props();

	const rows = $derived(firstRows(group.rows, keptCount(group.rows.length), chosen));
	const rest = $derived(restOf(group, chosen));

	let open = $state(false);
	let was = false;
	$effect(() => {
		if (asked === was) return;
		was = asked;
		if (asked) open = true;
	});
</script>

{#each rows as r, i (r.id)}
	<RecordRow row={r} {base} {chosen} style="--i: {String(i)}" />
{/each}
{#if group.all}
	<div class="l5-more">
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
				<KindList {group} {base} {chosen} onClose={shut} onFollow={() => (open = false)} />
			{/snippet}
		</Popup>
	</div>
{/if}
