<script lang="ts">
	// Every investment together (MA-459; board Investments 1a, all accounts), over the whole page (MA-473), its curve and
	// accounts at the left and its returns at the right when there is room: the total, the balances against the money put in, the combined return with how much of it is assumed, and
	// each account under whose it is, in its own currency, a link to its own page. Past five accounts, three show, every owner
	// among them, and the rest open over the page under whose they are (MA-465). Update opens the chat; nothing here adds an account, buys or sells. With none on record it
	// says how to begin.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import type { LongGroup } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import TwoSides from '#lib/components/shell/TwoSides.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { AccountRow, InvestmentsPage, InvestmentsSection } from '#lib/wealth/records.ts';
	import { firstAccounts } from './accounts.ts';
	import BalanceCurve from './BalanceCurve.svelte';
	import Gain from './Gain.svelte';
	import Money from './Money.svelte';
	import Tinted from './Tinted.svelte';
	import RecIcon from './RecIcon.svelte';
	import Returns from './Returns.svelte';
	import Words from './Words.svelte';

	let {
		page,
		wide = false
	}: {
		page: InvestmentsPage;
		/** The page has room for two sides. */
		wide?: boolean;
	} = $props();

	const shell = useShell();
	const uid = $props.id();
	const count = $derived(page.groups.reduce((n, g) => n + g.rows.length, 0));
	const returns = $derived(page.sections.filter((s) => s.kind === 'returns'));
	const others = $derived(page.sections.filter((s) => s.kind !== 'returns'));
	const shown = $derived(firstAccounts(page.groups));
	const kept = $derived(shown.reduce((n, rows) => n + rows.length, 0));
</script>

{#snippet acts(where: 'top' | 'low')}
	{#if page.admin}
		<div class="acts {where}">
			<button
				type="button"
				class="mp-btn mp-btn-tinted min-h-11"
				onclick={() => {
					shell.openChat(page.update);
				}}
			>
				<SquarePen class="lc lc-s" aria-hidden="true" />Update<span class="sr-only"> {page.title}</span>
			</button>
		</div>
	{/if}
{/snippet}

{#snippet account(r: AccountRow)}
	<a class="iv-ar" href={resolve('/assets/[id]', { id: r.id })} data-testid={TestIDs.investmentsAccount}>
		<span class="iv-cell nm">
			<span class="mp-sub mp-w6">{r.name}</span>
			<span class="mp-foot mp-ink2">{r.sub}</span>
		</span>
		<span class="iv-cell">
			<span class="mp-foot mp-ink2">Put in</span>
			<span class="mp-sub nowrap">
				{#if r.putIn}<Money fig={r.putIn} />{:else}<span class="iv-na">Not on record</span>{/if}
			</span>
		</span>
		<span class="iv-cell">
			<span class="mp-foot mp-ink2">{r.gain?.word ?? 'Gain'}, XIRR</span>
			<span class="mp-sub">
				{#if r.gain}<Gain gain={r.gain} />{:else}<span class="iv-na">Not known</span>{/if}
			</span>
			<span class="mp-chip chip-s mchip {r.xirr.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}">
				<Tinted text={r.xirr.text} rate={r.xirr.tone !== 'pause'} />
			</span>
		</span>
		<span class="iv-cell iv-r">
			<span class="mp-sub mp-w6 nowrap"><Money fig={r.fig} /></span>
			{#if r.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={r.alt} /></span>{/if}
			{#if !r.alt || r.when !== 'today'}<span class="mp-foot mp-ink2">{r.when}</span>{/if}
		</span>
		<ChevronRight class="lc go" aria-hidden="true" />
	</a>
{/snippet}

{#snippet accounts(rows: readonly AccountRow[])}
	{#each rows as r (r.id)}{@render account(r)}{/each}
{/snippet}

{#snippet ownerTotal(g: LongGroup<AccountRow>)}
	{@const owner = page.groups.find((x) => x.label === g.id)}
	{#if owner}<Money fig={owner.total} />{/if}
{/snippet}

{#snippet sections(some: readonly InvestmentsSection[])}
	{#each some as s, i (i)}
		{#if s.kind === 'curve'}
			<section class="sec"><BalanceCurve section={s} /></section>
		{:else if s.kind === 'returns'}
			<Returns section={s} {uid} />
		{:else}
			<section class="sec">
				<div class="note4">
					<RecIcon name="chart-line" />
					<div class="nb">
						<span class="mp-sub mp-w6">{s.title}</span>
						<span class="mp-foot mp-ink2">{s.text}</span>
					</div>
				</div>
			</section>
		{/if}
	{/each}
{/snippet}

{#snippet everyAccount()}
	<section class="sec" aria-labelledby="{uid}-a">
		<div class="ctl">
			<h3 id="{uid}-a" class="mp-hl m-0">The accounts</h3>
			<span class="mp-foot mp-ink2">{page.aside}</span>
		</div>
		<div class="iv-tbl">
			{#each page.groups as g, k (g.label)}
				<h4 class="iv-gh">
					<span class="mp-sub mp-w6">{g.label}</span>
					<span class="mp-sub mp-w6 nowrap"><Money fig={g.total} /></span>
				</h4>
				{@render accounts(shown[k] ?? [])}
			{/each}
		</div>
		{#if count > kept}
			<ShowAll
				title="The accounts"
				noun="accounts"
				groups={page.groups.map((g) => ({ id: g.label, label: g.label, rows: g.rows }))}
				rows={accounts}
				said={ownerTotal}
			/>
		{/if}
	</section>
{/snippet}

<article class="rec" aria-labelledby="{uid}-t" data-testid={TestIDs.investmentsView}>
	<section class="sec">
		<a class="backl" href={resolve('/assets')}><ChevronLeft class="lc" aria-hidden="true" />All assets</a>
		<div class="rech">
			<div class="flex min-w-0 flex-col gap-0.5">
				{#if page.over}<span class="mp-over mp-ink2">{page.over}</span>{/if}
				<h2 id="{uid}-t" class="mp-t2 ttl">{page.title}</h2>
			</div>
			{#if !page.empty}{@render acts('top')}{/if}
		</div>
		{#if page.empty}
			<p class="mp-sub pp">{page.emptyText ?? ''}</p>
			{#if page.admin}
				<button
					type="button"
					class="mp-btn mp-btn-primary min-h-11 self-start"
					onclick={() => {
						shell.openChat();
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Open the chat
				</button>
			{/if}
		{:else}
			<div class="bigr">
				<span class="mp-num-l"><Money fig={page.total} /></span>
				<span class="mp-sub mp-ink2">
					<Money fig={page.alt} />
					{#if page.altNote}· <Words text={page.altNote} />{/if}
				</span>
			</div>
			{@render acts('low')}
		{/if}
	</section>

	{#if !page.empty}
		{#if wide && returns.length > 0}
			<TwoSides>
				{#snippet left()}
					{@render sections(others)}
					{@render everyAccount()}
				{/snippet}
				{#snippet right()}{@render sections(returns)}{/snippet}
			</TwoSides>
		{:else}
			{@render sections(page.sections)}
			{@render everyAccount()}
		{/if}
	{/if}
</article>
