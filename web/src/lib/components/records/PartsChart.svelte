<script lang="ts">
	// What it is made of (MA-446, option A, picked 20 Dec 2026; board Web v4 · Assets and debts charts, A): a card at the
	// top of Assets and of Debts with one bar of the whole, split by a switch (Kind or Owner; Loan or Member). A tap on a
	// part, or on its row in the list, chooses it: the rest steps back, and its panel opens with its figure in pounds
	// and rupees, its share, what it holds (a record's line opens its sheet) and one button to where it lives: a record's
	// sheet, a kind's page, or a member's view, which changes the head's view and stays on the page. A second tap opens
	// it; Esc or × clears it.
	// The list is the chart's legend, its table and the keyboard's path (↑ ↓ move and choose, Enter opens, Esc clears),
	// so colour is never the only signal and a sliver too small to tap is chosen from its row. Every figure is the
	// api's; the card does no sums beyond laying the bar out. With amounts hidden every amount is the mask and nothing
	// spoken carries one; shares and shapes stay. Under Reduce Motion the dimming lands at once.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import type { KindTo, RecordTo } from '#lib/wealth/records.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import X from '@lucide/svelte/icons/x';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { barLabels } from './chart.ts';
	import Money from './Money.svelte';
	import Words from './Words.svelte';
	import {
		clears,
		isFact,
		partSaid,
		stepPart,
		tap,
		type ChartPart,
		type PartLine,
		type PartList,
		type PartSwitch,
		type PartTo,
		type PartsChart
	} from './parts.ts';

	let {
		chart,
		page,
		onview,
		chosen = $bindable(),
		split = $bindable()
	}: {
		chart: PartsChart;
		/** Which page the card is on: a record's sheet and a kind's page are that page's own. */
		page: 'assets' | 'debts';
		/** Shows a member's view of the page (the head's view pill); without it a part has no way to a view. */
		onview?: ((view: string) => void) | undefined;
		/** The part chosen, by its id. */
		chosen?: string | undefined;
		/** The switch shown, by its id; the first until one is pressed. */
		split?: PartSwitch['id'] | undefined;
	} = $props();

	const uid = $props.id();
	const privacy = usePrivacy();
	let cardW = $state(0);
	let barW = $state(0);
	let rowsEl = $state<HTMLElement | undefined>();
	let panelEl = $state<HTMLElement | undefined>();

	const sw = $derived(chart.switches.find((s) => s.id === split) ?? chart.switches[0]);
	const parts = $derived(sw?.parts ?? []);
	const active = $derived(parts.find((p) => p.id === chosen));
	/** Under 640 px of card the panel sits between the bar and the list, as the phone board draws it. */
	const narrow = $derived(cardW > 0 && cardW < 640);
	const labels = $derived(new Set(barLabels(parts, barW || 320)));
	const tabbable = $derived(active?.id ?? parts[0]?.id);
	const of = $derived(chart.of);
	const splitBy = $derived(`Split ${of.replace(/^of /, '')} by`);
	const facts = (lists: PartList[]) => lists.filter((l) => isFact(l) && l.lines.length > 0);
	const rows = (lists: PartList[]) => lists.filter((l) => !isFact(l) && l.lines.length > 0);

	/** A record's sheet or a kind's page, on this card's page. */
	function hrefOf(to: RecordTo | KindTo): ResolvedPathname {
		if ('record' in to)
			return page === 'debts' ? resolve('/debts/[id]', { id: to.record }) : resolve('/assets/[id]', { id: to.record });
		return page === 'debts'
			? resolve('/debts/kind/[kind]', { kind: to.kind })
			: resolve('/assets/kind/[kind]', { kind: to.kind });
	}

	/** Where a part's button links: an address, or none for a member's view, which is a button. */
	const linkOf = (to: PartTo): ResolvedPathname | undefined => ('view' in to ? undefined : hrefOf(to));

	/** Where a part can take the reader: always to an address; to a view only where the page can show one. */
	function reach(p: ChartPart): PartTo | undefined {
		return p.to !== undefined && (!('view' in p.to) || onview !== undefined) ? p.to : undefined;
	}

	function go(to: PartTo) {
		if ('view' in to) {
			chosen = undefined;
			onview?.(to.view);
			return;
		}
		void goto(hrefOf(to));
	}

	/** A second tap goes where the part lives, when the reader can go there; otherwise the part stays chosen. */
	function press(p: ChartPart) {
		const next = tap(chosen, p);
		chosen = next.chosen;
		if (next.go !== undefined && reach(p) !== undefined) go(next.go);
	}

	function focusRow(id: string) {
		[...(rowsEl?.querySelectorAll<HTMLElement>('[data-part]') ?? [])].find((el) => el.dataset.part === id)?.focus();
	}

	/** Clears the choice; from inside the panel, which then closes, focus goes back to the part's row. */
	function clear() {
		const was = chosen;
		const inPanel = panelEl?.contains(document.activeElement) === true;
		chosen = undefined;
		if (inPanel && was !== undefined) focusRow(was);
	}

	function onrowkey(event: KeyboardEvent, p: ChartPart) {
		const next = stepPart(
			parts.map((x) => x.id),
			p.id,
			event.key
		);
		if (next === undefined) return;
		event.preventDefault();
		chosen = next;
		focusRow(next);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!clears(event.key, chosen)) return;
		event.preventDefault();
		clear();
	}

	function show(id: PartSwitch['id']) {
		split = id;
		chosen = undefined;
	}
</script>

{#snippet factLine(x: PartLine)}<Words text={x.label} />{x.fig ? ' ' : ''}{#if x.fig}<span class="nowrap">
			<Money fig={x.fig} />
		</span>{/if}{x.text ? ' ' : ''}{#if x.text}<Words text={x.text} />{/if}{/snippet}

{#snippet lineBody(x: PartLine, link: boolean)}
	<span class="pc-ln">
		<span class="mp-sub"><Words text={x.label} /></span>
		{#if x.note}<small class="mp-foot mp-ink2"><Words text={x.note} /></small>{/if}
	</span>
	<span class="pc-lv">
		{#if x.fig}
			<span class="mp-sub mp-w6 nowrap"><Money fig={x.fig} /></span>
			{#if x.alt}<small class="mp-foot mp-ink2 nowrap"><Money fig={x.alt} /></small>{/if}
		{:else if x.text}
			<span class="mp-sub mp-w6"><Words text={x.text} /></span>
		{/if}
	</span>
	{#if link}<ChevronRight class="lc pc-chev" aria-hidden="true" />{:else}<span></span>{/if}
{/snippet}

{#snippet panel(p: ChartPart)}
	{@const to = reach(p)}
	<div
		class="pc-det"
		role="region"
		aria-label={p.label}
		data-testid={TestIDs.partsPanel}
		data-part={p.id}
		bind:this={panelEl}
	>
		<div class="pc-dh">
			<div class="pc-dt">
				<span class="mp-hl">{p.label}</span>
				<span class="mp-foot mp-ink2"><Words text={p.head} /></span>
			</div>
			<button
				type="button"
				class="pc-x"
				aria-label="Clear the choice"
				data-testid={TestIDs.partsClear}
				onclick={() => {
					clear();
				}}
			>
				<X class="lc" aria-hidden="true" />
			</button>
		</div>
		<div class="pc-dfig">
			<span class="mp-num-l"><Money fig={p.fig} /></span>
			{#if p.alt}<span class="mp-sub mp-ink2 nowrap"><Money fig={p.alt} /></span>{/if}
			<span class="mp-chip mp-neutral">{p.shareText} {of}</span>
		</div>
		{#if facts(p.lists).length > 0}
			<div class="pc-facts">
				{#each facts(p.lists) as l (l.title)}
					<div>
						<span class="mp-foot mp-ink2">{l.title}</span>
						<span class="mp-sub mp-w6">
							{#each l.lines as x, k (k)}{k > 0 ? ', ' : ''}{@render factLine(x)}{/each}
						</span>
					</div>
				{/each}
			</div>
		{/if}
		{#each rows(p.lists) as l (l.title)}
			<div class="pc-dlist">
				<span class="mp-foot mp-ink2">{l.title}</span>
				<div class="pc-drows" role="list" aria-label={l.title}>
					{#each l.lines as x, k (k)}
						{@const href = x.to ? hrefOf(x.to) : undefined}
						<div class="pc-drowi" role="listitem">
							{#if href}
								<a class="pc-drow pc-dlink" {href}>{@render lineBody(x, true)}</a>
							{:else}
								<div class="pc-drow">{@render lineBody(x, false)}</div>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/each}
		{#if to}
			{@const href = linkOf(to)}
			{#if href}
				<a class="mp-btn mp-btn-primary mp-btn-small pc-act" {href} data-testid={TestIDs.partsOpen}>
					{p.open ?? 'Open'}<ChevronRight class="lc" aria-hidden="true" />
				</a>
			{:else}
				<button
					type="button"
					class="mp-btn mp-btn-primary mp-btn-small pc-act"
					data-testid={TestIDs.partsOpen}
					onclick={() => {
						go(to);
					}}
				>
					{p.open ?? 'Open'}<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		{/if}
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
	class="mp-card pc"
	aria-labelledby="{uid}-t"
	data-testid={TestIDs.partsChart}
	bind:clientWidth={cardW}
	{onkeydown}
>
	<div class="pc-ch">
		<div class="pc-cht">
			<h2 id="{uid}-t" class="mp-hl m-0">{chart.title}</h2>
			{#if sw}
				<p class="mp-foot mp-ink2 pp">
					{privacy.on ? sw.hidden : sw.line}
					{narrow
						? 'Tap a part to see it.'
						: 'Tap a part to see it; tap it again, or Open, to go to it. On a keyboard: Tab to the list, ↑ ↓ to move, Enter to open, Esc to clear.'}
				</p>
			{/if}
		</div>
		{#if chart.switches.length > 1}
			<div class="mp-seg pc-segc" role="group" aria-label={splitBy}>
				{#each chart.switches as s (s.id)}
					<button
						type="button"
						class="mp-seg-i"
						class:on={s.id === sw?.id}
						aria-pressed={s.id === sw?.id}
						data-testid={TestIDs.partsSwitch}
						onclick={() => {
							show(s.id);
						}}
					>
						{s.label}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	{#if sw && parts.length > 0}
		<div class="pc-cols" class:pc-two={!narrow && active !== undefined}>
			<div class="pc-acl">
				<div class="pc-bar" aria-hidden="true" bind:clientWidth={barW} data-testid={TestIDs.partsBar}>
					{#each parts as p (p.id)}
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
						<span
							class="pc-seg tone-{p.tone}"
							class:on={active?.id === p.id}
							class:pc-dim={active !== undefined && active.id !== p.id}
							style:flex-grow={p.share}
							data-part={p.id}
							onclick={() => {
								press(p);
							}}
						></span>
					{/each}
				</div>
				<div class="pc-barl mp-foot mp-ink2" aria-hidden="true">
					{#each parts as p, i (p.id)}
						<span style:flex-grow={p.share}>{labels.has(i) ? p.shareText : ''}</span>
					{/each}
				</div>
				{#if narrow && active}{@render panel(active)}{/if}
				<div
					class="pc-lgrid"
					class:pc-wide={!narrow && active === undefined}
					role="group"
					aria-label="{chart.title}, by {sw.label.toLowerCase()}"
					bind:this={rowsEl}
				>
					{#each parts as p (p.id)}
						<button
							type="button"
							class="pc-lrow"
							class:on={active?.id === p.id}
							class:pc-dim={active !== undefined && active.id !== p.id}
							data-part={p.id}
							data-testid={TestIDs.partsRow}
							aria-pressed={active?.id === p.id}
							aria-label={partSaid(p, of, privacy.on)}
							tabindex={tabbable === p.id ? 0 : -1}
							onclick={() => {
								press(p);
							}}
							onkeydown={(event) => {
								onrowkey(event, p);
							}}
						>
							<span class="pc-sw tone-{p.tone}" aria-hidden="true"></span>
							<span class="pc-ln">
								<span class="mp-sub mp-w6">{p.label}</span>
								{#if p.sub}<small class="mp-foot mp-ink2"><Words text={p.sub} /></small>{/if}
							</span>
							<span class="pc-lv">
								<span class="mp-sub mp-w6 nowrap"><Money fig={p.fig} /></span>
								{#if p.alt}<small class="mp-foot mp-ink2 nowrap"><Money fig={p.alt} /></small>{/if}
							</span>
							<span class="pc-ls mp-foot mp-w6">{p.shareText}</span>
						</button>
					{/each}
				</div>
			</div>
			{#if !narrow && active}
				<div class="pc-acr">{@render panel(active)}</div>
			{/if}
		</div>
	{/if}
	<p class="sr-only" aria-live="polite">{active ? partSaid(active, of, privacy.on) : ''}</p>
	{#if chart.foot}<p class="mp-foot mp-ink2 pp m-0">{chart.foot}</p>{/if}
</section>

<style>
	/* The board's own sizes (Web v4 · Assets and debts charts, A); every colour is a token. */
	.pc {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 18px 20px 20px;
		min-width: 0;
	}
	.pc-ch {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px 16px;
		flex-wrap: wrap;
	}
	.pc-cht {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		flex: 1 1 320px;
		max-width: 760px;
	}
	.pc-segc {
		flex: 0 1 240px;
		min-width: 0;
	}
	.pc-segc .mp-seg-i {
		text-align: center;
	}
	.pc-cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 20px 28px;
		align-items: start;
	}
	.pc-cols.pc-two {
		grid-template-columns: minmax(0, 1.35fr) minmax(300px, 1fr);
	}
	.pc-acl,
	.pc-acr {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	/* the bar: a 2 px gap of the surface between parts; the chosen part lifts, the rest step back */
	.pc-bar {
		display: flex;
		gap: 2px;
		height: 36px;
		border-radius: 10px;
		overflow: hidden;
	}
	.pc-seg {
		display: block;
		flex: 0 1 0;
		min-width: 4px;
		height: 100%;
		cursor: pointer;
	}
	.pc-seg:first-child {
		border-radius: 10px 4px 4px 10px;
	}
	.pc-seg:last-child {
		border-radius: 4px 10px 10px 4px;
	}
	.pc-seg:only-child {
		border-radius: 10px;
	}
	.pc-seg.pc-dim {
		opacity: 0.32;
	}
	.pc-seg.on {
		box-shadow:
			inset 0 0 0 3px var(--mp-surface),
			inset 0 0 0 5px var(--mp-ink);
	}
	.pc-barl {
		display: flex;
		gap: 2px;
		margin-top: -6px;
		font-variant-numeric: tabular-nums;
	}
	.pc-barl > span {
		flex: 0 1 0;
		min-width: 4px;
		overflow: hidden;
		white-space: nowrap;
	}

	/* the list: one row per part, 52 px tall */
	.pc-lgrid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		column-gap: 16px;
	}
	.pc-lgrid.pc-wide {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.pc-lrow {
		display: grid;
		grid-template-columns: 14px minmax(0, 1fr) auto 52px;
		align-items: center;
		column-gap: 12px;
		min-height: 52px;
		padding: 6px 10px;
		border: 0;
		border-radius: 12px;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		width: 100%;
		box-sizing: border-box;
		cursor: pointer;
		box-shadow: inset 0 1px 0 var(--mp-line);
	}
	.pc-lrow:first-child,
	.pc-lgrid.pc-wide .pc-lrow:nth-child(2) {
		box-shadow: none;
	}
	.pc-lrow.on {
		background: var(--mp-surface-2);
		box-shadow: inset 0 0 0 2px var(--mp-ink);
	}
	.pc-lrow.on + .pc-lrow {
		box-shadow: none;
	}
	.pc-lrow:focus-visible {
		outline: 3px solid var(--mp-focus);
		outline-offset: 2px;
	}
	.pc-lrow.pc-dim .pc-sw {
		opacity: 0.45;
	}
	.pc-sw {
		width: 14px;
		height: 14px;
		border-radius: 4px;
		display: inline-block;
	}
	.pc-ln {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.pc-ln small,
	.pc-lv small {
		font-size: 0.8125rem;
	}
	.pc-lv {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 1px;
		font-variant-numeric: tabular-nums;
	}
	.pc-ls {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	/* the chosen part, in pounds and rupees */
	.pc-det {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px 16px 16px;
		border-radius: var(--mp-r-card);
		background: var(--mp-surface-2);
		min-width: 0;
	}
	.pc-dh {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}
	.pc-dt {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.pc-dt .mp-hl {
		overflow-wrap: anywhere;
	}
	.pc-x {
		width: 44px;
		height: 44px;
		margin: -10px -10px -10px 0;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 12px;
		background: transparent;
		color: var(--mp-ink-2);
		flex: none;
		cursor: pointer;
	}
	.pc-dfig {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 12px;
		font-variant-numeric: tabular-nums;
	}
	.pc-dfig .mp-chip {
		align-self: center;
	}
	.pc-facts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 10px 16px;
	}
	.pc-facts > div {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.pc-dlist {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	.pc-drows {
		display: flex;
		flex-direction: column;
		border-top: 1px solid var(--mp-line);
	}
	.pc-drowi {
		border-bottom: 1px solid var(--mp-line);
	}
	.pc-drow {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 16px;
		align-items: center;
		gap: 10px;
		min-height: 52px;
	}
	.pc-dlink {
		color: inherit;
		text-decoration: none;
		border-radius: 8px;
	}
	.pc-dlink:hover {
		background: var(--mp-surface);
	}
	.pc-dlink:focus-visible {
		outline: 3px solid var(--mp-focus);
		outline-offset: 2px;
	}
	.pc-drow :global(.pc-chev) {
		width: 16px;
		height: 16px;
		color: var(--mp-ink-2);
	}
	.pc-act {
		align-self: flex-start;
		gap: 4px;
	}

	@media (prefers-reduced-motion: no-preference) {
		.pc-seg,
		.pc-lrow,
		.pc-lrow .pc-sw {
			transition: opacity var(--mp-t-tap, 120ms) ease;
		}
	}
</style>
