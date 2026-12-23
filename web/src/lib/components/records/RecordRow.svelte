<script lang="ts">
	// One record in a list (MA-217, MA-214, MA-381): its two letters, its name and the line under it, a loan's progress,
	// its chip and how its XIRR came (2c: a mark, never a button, as the row is one link, S18), and its figure in its own
	// currency with the head's beside it; a link to its own address, marked while it is the one open beside the list.
	// MA-469 (option 1c): an asset has its small picture in the letters' place, and what it rose or fell by under its
	// figure, in per cent or, for a pension, the amount (MA-471). Under a step of the money trail it shows its part of that step alone.
	import { resolve } from '$app/paths';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import type { TrailPart } from '#lib/wealth/trail.ts';
	import MiniPic from './MiniPic.svelte';
	import Money from './Money.svelte';
	import RecChip from './RecChip.svelte';
	import RecIcon from './RecIcon.svelte';
	import Tinted from './Tinted.svelte';
	import { preOf, toneOf } from './trail.ts';
	import Words from './Words.svelte';
	import '#lib/styles/trail.css';

	let {
		row,
		base,
		chosen,
		style,
		part
	}: {
		row: ListRow;
		base: '/assets' | '/debts';
		chosen: string | undefined;
		style?: string | undefined;
		/** Its part of the step it is listed under (MA-469). */
		part?: TrailPart;
	} = $props();

	/** A pension's income has its "a year" on the line under it (MA-471). */
	const fig = $derived(row.pic?.kind === 'income' ? { amount: row.fig.amount, currency: row.fig.currency } : row.fig);
</script>

<a
	class="rr"
	class:on={row.id === chosen}
	href={resolve(`${base}/[id]`, { id: row.id })}
	aria-current={row.id === chosen ? 'page' : undefined}
	title={row.name}
	{style}
>
	{#if row.pic}<MiniPic pic={row.pic} />{:else}
		<span class="mp-row-lead mp-neutral" aria-hidden="true">{row.lead}</span>
	{/if}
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
		{#if !part && (row.chip !== undefined || row.xirr !== undefined)}
			<span class="tags">
				{#if row.chip}<RecChip chip={row.chip} small />{/if}
				{#if row.xirr}
					<span
						class="mp-chip chip-s mchip {row.xirr.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}"
						data-testid={TestIDs.xirrMark}
					>
						<RecIcon name="info" small /><Tinted text={row.xirr.text} rate={row.xirr.tone !== 'pause'} />
					</span>
				{/if}
			</span>
		{/if}
	</div>
	<div class="rv">
		{#if part}
			<span class="mp-sub mp-w6 nowrap {toneOf(part.way)}">
				{preOf(part.way)}<Money fig={part.fig} />
			</span>
		{:else}
			<span class="mp-sub mp-w6 nowrap"><Money {fig} /></span>
			{#if row.pic?.kind === 'income'}<span class="mp-foot mp-ink2">{row.fig.post?.trim()}</span>{/if}
			{#if row.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={row.alt} /></span>{/if}
			{#if row.gain}
				<span class="trl-pct {row.gain.up ? 'mp-up' : 'mp-dq'}">
					{row.gain.up ? '▲' : '▼'}
					{#if row.gain.fig}<Money fig={row.gain.fig} />{:else}{row.gain.pct}{/if}
				</span>
			{/if}
		{/if}
	</div>
</a>
