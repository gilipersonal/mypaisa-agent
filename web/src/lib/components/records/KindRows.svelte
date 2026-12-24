<script lang="ts">
	// A kind's rows on Assets and Debts (MA-465, the pick 1a): five or fewer whole; past five its three largest,
	// then one line for the rest, so the figures still add up, and "Show all 34
	// deposits", which opens them over the page. The kind's own address opens it too, and closing it goes back to the
	// page's.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import KindList from './KindList.svelte';
	import { kindName } from './kinds.ts';
	import Money from './Money.svelte';
	import RecordRow from './RecordRow.svelte';

	let {
		group,
		base,
		asked = false
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		/** The page is at this kind's address. */
		asked?: boolean;
	} = $props();

	const rows = $derived(group.rows.slice(0, keptCount(group.rows.length)));
	const rest = $derived(group.rest);

	let open = $state(false);
	let was = false;
	$effect(() => {
		if (asked === was) return;
		was = asked;
		if (asked) open = true;
	});
</script>

{#each rows as r, i (r.id)}
	<RecordRow row={r} {base} style="--i: {String(i)}" />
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
				<KindList {group} {base} onClose={shut} onFollow={() => (open = false)} />
			{/snippet}
		</Popup>
	</div>
{/if}
