<script lang="ts">
	// One record in a list (MA-217, MA-214, MA-381): its two letters, its name and the line under it, a loan's progress,
	// its chip and how its XIRR came (2c: a mark, never a button, as the row is one link, S18), and its figure in its own
	// currency with the head's beside it; a link to its own address.
	// MA-503: an asset has its type's picture in the letters' place; where no type was sent, MA-469's small one (option 1c).
	// Under its figure is what it rose or fell by, in per cent or, for a pension, the amount (MA-471). Under a step of the
	// money trail it shows its part of that step alone.
	// MA-491 (2a): with its two tags the row holds a second press, so its name is the link and covers the row, and the tags,
	// and the figure that rose or fell (MA-492), stand over it. The words fill each line beside the figures.
	import { resolve } from '$app/paths';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import type { TrailPart } from '#lib/wealth/trail.ts';
	import Lit from './change/Lit.svelte';
	import MiniPic from './MiniPic.svelte';
	import Money from './Money.svelte';
	import RecChip from './RecChip.svelte';
	import RecIcon from './RecIcon.svelte';
	import { ofRow } from './rec-pic.ts';
	import RecPic from './RecPic.svelte';
	import RowTags from './tags/RowTags.svelte';
	import Tinted from './Tinted.svelte';
	import { preOf, toneOf } from './trail.ts';
	import Words from './Words.svelte';
	import '#lib/styles/trail.css';

	let {
		row,
		base,
		style,
		part,
		line
	}: {
		row: ListRow;
		base: '/assets' | '/debts';
		style?: string | undefined;
		/** Its part of the step it is listed under (MA-469). */
		part?: TrailPart;
		/** Its name as a line of the list, which moves when the list is kept to a word (MA-491). */
		line?: string;
	} = $props();

	const privacy = usePrivacy();
	const picture = $derived(ofRow(row, privacy.on));
	/** A pension's income has its "a year" on the line under it (MA-471). */
	const fig = $derived(row.pic?.kind === 'income' ? { amount: row.fig.amount, currency: row.fig.currency } : row.fig);
</script>

{#snippet lead()}
	{#if picture}<RecPic {picture} />{:else if row.pic}<MiniPic pic={row.pic} />{:else}
		<span class="mp-row-lead mp-neutral" aria-hidden="true">{row.lead}</span>
	{/if}
{/snippet}

{#snippet chips()}
	{#if row.chip}<RecChip chip={row.chip} small />{/if}
	{#if row.xirr}
		<span
			class="mp-chip chip-s mchip {row.xirr.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}"
			data-testid={TestIDs.xirrMark}
		>
			<RecIcon name="info" small /><Tinted text={row.xirr.text} rate={row.xirr.tone !== 'pause'} />
		</span>
	{/if}
{/snippet}

{#snippet gained(cls = '')}
	{#if row.gain}
		<span class="trl-pct {cls} {row.gain.up ? 'mp-up' : 'mp-dq'}">
			{row.gain.up ? '▲' : '▼'}
			{#if row.gain.fig}<Money fig={row.gain.fig} />{:else}{row.gain.pct}{/if}
		</span>
	{/if}
{/snippet}

{#if !part && (row.tags !== undefined || row.change !== undefined)}
	<div class="rr lt-row" {style} data-line={line}>
		{@render lead()}
		<div class="lt-b">
			<div class="lt-1">
				<a class="mp-sub mp-w6 lt-nm" href={resolve(`${base}/[id]`, { id: row.id })} title={row.name}>
					<span>{row.name}</span>
				</a>
				<span class="mp-sub mp-w6 nowrap lt-fig"><Money {fig} /></span>
			</div>
			<div class="lt-2">
				{#if row.pic?.kind === 'income'}<span class="mp-foot mp-ink2 nowrap lt-alt">{row.fig.post?.trim()}</span>{/if}
				{#if row.alt}<span class="mp-foot mp-ink2 nowrap lt-alt"><Money fig={row.alt} /></span>{/if}
				{#if row.change}<span class="lt-gain"><Lit change={row.change} lead="pct" /></span>{:else}{@render gained(
						'lt-gain'
					)}{/if}
				<span class="mp-foot mp-ink2 lt-who"><Words text={row.about ?? row.note} /></span>
				{@render chips()}
				{#if row.tags}<RowTags {row} tags={row.tags} />{/if}
			</div>
		</div>
	</div>
{:else}
	<a class="rr" href={resolve(`${base}/[id]`, { id: row.id })} title={row.name} {style} data-line={line}>
		{@render lead()}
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
				<span class="tags">{@render chips()}</span>
			{/if}
		</div>
		<div class="rv">
			{#if part && row.change?.way === part.way}
				<Lit change={{ ...row.change, fig: part.fig }} plain />
			{:else if part}
				<span class="mp-sub mp-w6 nowrap {toneOf(part.way)}">
					{preOf(part.way)}<Money fig={part.fig} />
				</span>
			{:else}
				<span class="mp-sub mp-w6 nowrap"><Money {fig} /></span>
				{#if row.pic?.kind === 'income'}<span class="mp-foot mp-ink2">{row.fig.post?.trim()}</span>{/if}
				{#if row.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={row.alt} /></span>{/if}
				{@render gained()}
			{/if}
		</div>
	</a>
{/if}
