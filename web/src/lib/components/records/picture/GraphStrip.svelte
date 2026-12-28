<script lang="ts">
	// What stands round an account's or a pension's graph in place of the figures (MA-489): its payments, balances, parts,
	// values and years, a few of each, and every one of them in a pop-up. `ledger` is the button that opens every payment or
	// every balance with its pencils, drawn by the page, which holds the one editor.
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import Popup from '#lib/components/lists/Popup.svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import type { GrewPoint } from '#lib/wealth/pension.ts';
	import type { GraphDraw, GraphYear } from '#lib/wealth/picture.ts';
	import type { InsidePart, RecordSheet } from '#lib/wealth/records.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import Words from '../Words.svelte';
	import XirrWorking from '../XirrWorking.svelte';
	import { unitsText, wordsOf, type LedgerTab } from '../accounts.ts';
	import { dayShort, runDays, runTitle, swatchOf, valuesOf } from './graph-rows.ts';
	import Tile from './graph-tile.svelte';
	import type { PicState } from './pic.svelte.ts';

	interface Props {
		draw: GraphDraw;
		sheet: RecordSheet;
		pic: PicState;
		masked: boolean;
		ledger?: Snippet<[tab: LedgerTab, opens: string]> | undefined;
	}
	let { draw, sheet, pic, masked, ledger }: Props = $props();

	const shell = useShell();
	const some = 4;
	const few = 3;

	const book = $derived(sheet.sections.find((s) => s.kind === 'ledger'));
	const pays = $derived(book?.payments);
	/** Every payment, newest first; where they are few, the short list is all of them. */
	const paid = $derived(
		pays?.history
			? pays.history.years.flatMap((y) =>
					y.rows.map((r) => ({ id: r.id, on: `${r.day} ${y.label}`, fig: r.fig, way: r.way }))
				)
			: (pays?.runs ?? []).map((r) => ({ id: r.id, on: wordsOf(r.note), fig: r.fig, way: r.way }))
	);
	const inside = $derived(sheet.sections.find((s) => s.kind === 'inside'));

	const partsIn = (n: number) => `${String(n)} ${n === 1 ? 'part' : 'parts'}`;

	const grew = $derived(sheet.sections.find((s) => s.kind === 'grew'));
	const values = $derived(grew ? [...valuesOf(grew)].reverse() : []);
	/** Newest first, as they are sent. */
	const years = $derived(draw.years ?? []);
	const fact = (id: string) => sheet.picture?.facts?.find((f) => f.id === id);
	const growth = $derived(fact('growth'));
	const later = $derived(fact('later'));
	let why = $state(false);
</script>

{#snippet units(n: string)}
	{#if masked}<span role="img" aria-label="hidden">{unitsText(n, true)}</span>{:else}{n}{/if} units
{/snippet}
{#snippet part(r: InsidePart, i: number)}
	<span class="gx-r r4">
		{#if !masked}<i class="gx-sw {swatchOf(r, i)}" aria-hidden="true"></i>{/if}
		<span class="nm">
			{r.name}
			{#if r.fig && r.units}<span class="mp-ink2 nowrap">{@render units(r.units)}</span>{/if}
		</span>
		{#if !masked && r.share !== undefined}
			<span class="gt" aria-hidden="true"><i style:width="{r.share * 100}%"></i></span>
		{/if}
		{#if !masked}<span class="q">{r.shareText ?? ''}</span>{/if}
		<span class="n">
			{#if r.fig}<Money fig={r.fig} />{:else if r.units}{@render units(r.units)}{/if}
		</span>
	</span>
{/snippet}
{#snippet parts(rows: readonly InsidePart[])}
	<div class="gx-all">
		{#each rows as r, i (i)}{@render part(r, i)}{/each}
	</div>
{/snippet}

{#snippet year(y: GraphYear)}
	<span class="gx-r r3">
		<span>{y.label}</span>
		{#if masked}<span></span>{:else}<span class="gt" aria-hidden="true"><i style:width="{y.y * 100}%"></i></span>{/if}
		<span class="n"><Money fig={{ ...y.change.fig, pre: y.change.way === 'down' ? '−' : '+' }} /></span>
	</span>
{/snippet}
{#snippet allYears(rows: readonly GraphYear[])}
	<div class="gx-all">
		{#each rows as y (y.label)}{@render year(y)}{/each}
	</div>
{/snippet}

{#snippet allValues(rows: readonly GrewPoint[])}
	<ul class="gx-list">
		{#each rows as p (p.day)}
			<li>
				<span><b>{p.label}</b><span class="mp-foot mp-ink2">{p.note}</span></span>
				<b><Money fig={p.fig} /></b>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="gx {draw.of}" data-strip={draw.of}>
	{#if draw.of === 'account'}
		{#if book && paid.length > 0}
			{#snippet all()}
				{@render ledger?.('payments', `All ${String(paid.length)}`)}
			{/snippet}
			<Tile {pic} key="payments" label="Payments" {all}>
				<span class="wide-only">
					{#each pays?.runs.slice(0, some) ?? [] as r (r.id)}
						<span class="gx-r r3">
							<span><Bits bits={runTitle(r.title)} /></span>
							<span class="q">{runDays(wordsOf(r.note))}</span>
							<span class="n way-{r.way}"><Money fig={r.fig} /></span>
						</span>
					{/each}
				</span>
				<span class="slim-only">
					{#each paid.slice(0, few) as r (r.id)}
						<span class="gx-r r2">
							<span>{dayShort(r.on)}</span><span class="n way-{r.way}"><Money fig={r.fig} /></span>
						</span>
					{/each}
				</span>
			</Tile>
		{/if}
		{#if book}
			{#snippet all()}
				{@render ledger?.('balances', `All ${String(book.balances.rows.length)}`)}
			{/snippet}
			<Tile {pic} key="balances" label="Balances" more=", and the gain by then" {all}>
				<span class="wide-only">
					{#each book.balances.rows.slice(0, some) as r (r.id)}
						<span class="gx-r r3">
							<span>{wordsOf(r.title)}</span>
							<span class="n"><Money fig={r.fig} /></span>
							<span class="n" class:mp-up={r.gain?.up === true} class:mp-dq={r.gain?.up === false}>
								{#if r.gain}<span class="sr-only">{r.gain.word}</span> <Money fig={r.gain.fig} />{/if}
							</span>
						</span>
					{/each}
				</span>
				<span class="slim-only">
					{#each book.balances.rows.slice(0, few) as r (r.id)}
						<span class="gx-r r2">
							<span>{dayShort(wordsOf(r.title))}</span><span class="n"><Money fig={r.fig} /></span>
						</span>
					{/each}
				</span>
			</Tile>
		{/if}
		{#if inside && inside.rows.length > 0}
			{#snippet all()}
				{#if inside.rows.length > 5}
					<ShowAll
						label="All {inside.rows.length}"
						title={inside.title}
						noun="parts"
						groups={[{ id: 'all', rows: inside.rows }]}
						rows={parts}
					/>
				{/if}
			{/snippet}
			<Tile {pic} key="now" label="{inside.title} · {inside.aside ?? partsIn(inside.rows.length)}" wide {all}>
				{#each inside.rows.slice(0, inside.rows.length > 5 ? some : 5) as r, i (i)}{@render part(r, i)}{/each}
				{#if inside.foot}<span class="gx-s"><Bits bits={inside.foot} /></span>{/if}
			</Tile>
		{/if}
	{:else}
		{#if values.length > 0}
			{#snippet all()}
				{#if values.length > few}
					<ShowAll
						label="All {values.length}"
						title="Every value"
						noun="values"
						groups={headed(values, (p) => p.label.slice(-4))}
						rows={allValues}
					/>
				{/if}
			{/snippet}
			<Tile {pic} key="values" label="Newest values" {all}>
				{#each values.slice(0, few) as p (p.day)}
					<span class="gx-r r2">
						<span>
							<span class="wide-only in">{p.label}</span><span class="slim-only in">{dayShort(p.label)}</span>
						</span>
						<span class="n"><Money fig={p.fig} /></span>
					</span>
				{/each}
			</Tile>
		{/if}
		{#if years.length > 0}
			{#snippet all()}
				{#if years.length > few}
					<ShowAll
						label="All {years.length}"
						title="What each year added"
						noun="years"
						groups={[{ id: 'all', rows: years }]}
						rows={allYears}
					/>
				{/if}
			{/snippet}
			{@const [name = 'Each year', to] = (fact('years')?.label ?? '').split(/(?= to )/)}
			<Tile {pic} key="years" label={name || 'Each year'} {...to ? { more: to } : {}} {all}>
				{#each years.slice(0, few) as y (y.label)}{@render year(y)}{/each}
			</Tile>
		{/if}
		{#if growth}
			{@const working = sheet.xirr?.working}
			{#snippet all()}
				{#if working}
					<Popup label="Why" title={working.title} bind:open={why}>
						{#snippet children(shut)}
							<div class="hs gx-why">
								<XirrWorking
									{working}
									onOffer={(ask: string) => {
										why = false;
										shell.openChat(ask);
									}}
								>
									{#snippet close()}
										<button type="button" class="iconbtn rnd" aria-label="Close" onclick={shut}>
											<X class="lc" aria-hidden="true" />
										</button>
									{/snippet}
								</XirrWorking>
							</div>
						{/snippet}
					</Popup>{/if}
			{/snippet}
			<Tile {pic} key="growth" label={growth.label} {all}>
				<b class="gx-v"><Words text={growth.text ?? ''} /></b>
				{#if growth.sub}<span class="gx-s"><Bits bits={growth.sub} /></span>{/if}
			</Tile>
		{/if}
		{#if later?.fig}
			<Tile {pic} key="later" label={later.label}>
				<b class="gx-v"><Money fig={later.fig} /></b>
				{#if later.sub}<span class="gx-s"><Bits bits={later.sub} /></span>{/if}
			</Tile>
		{/if}
	{/if}
</div>
