<script lang="ts">
	// One record in a list (MA-217, MA-214, MA-381): its two letters, its name and the line under it, a loan's progress,
	// its chip, and its figure in its own currency with the head's beside it; a link to its own address, marked while it
	// is the one open beside the list.
	import { resolve } from '$app/paths';
	import type { ListRow } from '#lib/wealth/records.ts';
	import Money from './Money.svelte';
	import RecChip from './RecChip.svelte';
	import Words from './Words.svelte';

	let {
		row,
		base,
		chosen,
		style
	}: { row: ListRow; base: '/assets' | '/debts'; chosen: string | undefined; style?: string | undefined } = $props();
</script>

<a
	class="rr"
	class:on={row.id === chosen}
	href={resolve(`${base}/[id]`, { id: row.id })}
	aria-current={row.id === chosen ? 'page' : undefined}
	title={row.name}
	{style}
>
	<span class="mp-row-lead mp-neutral" aria-hidden="true">{row.lead}</span>
	<div class="rt">
		<span class="mp-sub mp-w6">{row.name}</span>
		<span class="mp-foot mp-ink2"><Words text={row.note} /></span>
		{#if row.repaid}
			<span class="prog">
				<span class="mp-track pt" aria-hidden="true">
					<span style:width="{row.repaid.share * 100}%"></span>
				</span><span class="mp-cap mp-ink2">{row.repaid.text}</span>
			</span>
		{/if}
		{#if row.chip}<span class="tags"><RecChip chip={row.chip} small /></span>{/if}
	</div>
	<div class="rv">
		<span class="mp-sub mp-w6 nowrap"><Money fig={row.fig} /></span>
		{#if row.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={row.alt} /></span>{/if}
	</div>
</a>
