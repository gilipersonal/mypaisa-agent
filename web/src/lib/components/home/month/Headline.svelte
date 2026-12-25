<script lang="ts">
	// Total wealth, first (MA-477 AC1): in the page's currency, with the same total in the other three a tap away; what is
	// ours and what is owed as one bar on a wide page; and what is ready to spend, at maturity and still to come. It stands
	// at today's value whatever month is shown, and says so. Its label opens Assets, as the panel's foot opens Debts. The
	// figure counts up once as Home reveals (MA-390 1c), and takes the coral wash when a refetch or another view moves it;
	// another currency only swaps it. A press on what is owed sends its piece out to the loans' own bars, and one on what is
	// ours lifts it; each then says its figure at the month shown, until it is put back (MA-484).
	import '#lib/styles/home-pieces.css';
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { untrack } from 'svelte';
	import { currencyOf } from '#lib/components/header/options.ts';
	import { countUp } from '#lib/components/home/count.ts';
	import { moved } from '#lib/components/loading/moved.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { Decimal } from '#lib/formatting/money.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { TotalFig } from '#lib/wealth/home.ts';
	import type { DisplayCurrency } from '#lib/wealth/overview.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import { outOf } from './cards-out.svelte.ts';
	import { piecesOf } from './cards.ts';
	import { brief, lengthOf, loansSaid, oursSaid } from './panel.ts';

	let { choice }: { choice: HomeChoice } = $props();
	const privacy = usePrivacy();
	const out = $derived(outOf(choice));
	const month = $derived(choice.month);
	/** Whether what is owed has pieces to send; without them it lifts, as what is ours does. */
	const goes = $derived(piecesOf(choice.page.loans, choice.at, privacy.on) !== undefined);
	const total = $derived(choice.page.total);
	/** The page's currency, until another is tapped; a change of the page's own puts it back. */
	const own = $derived(choice.page.months[0]?.owed.currency ?? 'GBP');
	let currency: DisplayCurrency = $derived(own);
	const shown = $derived(total.figs.find((f) => f.currency === currency) ?? total.figs[0]);
	const others = $derived(total.figs.filter((f) => f !== shown));
	/** The same total whatever currency it is read in, so a currency tapped never washes it. */
	const same = $derived(total.figs[0]?.fig.amount);
	/** How many characters the three amounts take side by side on a phone. */
	const wide = $derived(total.stats.reduce((n, s) => n + lengthOf(s.fig, privacy.on), 0));

	// The count, once, as the figure is first shown. A currency tapped meanwhile lands it.
	let counting = $state<Decimal | undefined>();
	let land: (() => void) | undefined;
	$effect(() =>
		untrack(() => {
			if (!shown) return;
			land = countUp(shown.fig.amount, (figure) => (counting = figure), privacy.on);
			return land;
		})
	);

	/** What a screen reader hears after a tap: the total in the currency tapped. */
	let heard = $state(false);
	const inFull = (f: TotalFig) => maskedMoney(f.fig.amount, f.currency, false, { whole: true });
	const nameOf = (f: TotalFig) => {
		const name = currencyOf(f.currency).name;
		return name.startsWith('US') ? name : name.toLowerCase();
	};

	function swap(to: TotalFig) {
		land?.();
		currency = to.currency;
		heard = true;
	}
</script>

<div class="hm-lead">
	<div>
		<div class="hm-title">
			<a
				class="hm-total"
				href={resolve('/assets')}
				aria-label="{total.label}, open Assets"
				data-testid={TestIDs.homeAssets}
			>
				<span class="mp-w6">{total.label}</span><ChevronRight class="lc" aria-hidden="true" />
			</a>
			<span class="hm-kept" class:on={choice.ahead}>{total.kept}</span>
		</div>
		{#if shown}
			<div
				class="hm-big"
				class:long={shown.currency === 'INR'}
				style:--n={lengthOf(shown.fig, privacy.on)}
				data-testid={TestIDs.homeTotal}
				aria-hidden={counting !== undefined && !privacy.on}
				use:moved={same}
			>
				<Amount fig={{ ...shown.fig, amount: counting ?? shown.fig.amount }} />
			</div>
			<!-- by its place, not its currency: the button tapped stays, with the focus, and takes back what it swapped -->
			<div class="hm-ccy" role="group" aria-label="The total in another currency">
				{#each others as f, i (i)}
					<button
						type="button"
						aria-label="Show the total in {nameOf(f)}{privacy.on ? '' : `: ${inFull(f)}`}"
						data-testid={TestIDs.homeCurrency}
						data-currency={f.currency}
						onclick={() => {
							swap(f);
						}}
					>
						<b>
							{#if privacy.on}{maskedMoney(f.fig.amount, f.currency, true)}{:else}
								{#if f.currency !== 'INR'}<span class="hm-full">{inFull(f)}</span>{/if}
								<span class="hm-brief">{brief(f.fig.amount, f.currency)}</span>
							{/if}
						</b>
						<small>{f.rate ?? shown.rate ?? ''}</small>
					</button>
				{/each}
			</div>
			<p class="sr-only" role="status">
				{heard ? `${total.label} in ${nameOf(shown)}: ${privacy.on ? 'hidden' : inFull(shown)}` : ''}
			</p>
		{/if}
	</div>

	<!-- a viewer's copy says nothing of what is owed against what is owned (docs/backend/home-month-design.md §3.13) -->
	{#if choice.page.debt !== 'none' && month.owedShare !== undefined}
		<div class="hm-split">
			<div>
				<button
					type="button"
					class="hm-half"
					aria-pressed={out.what === 'ours'}
					data-testid={TestIDs.homeOursHalf}
					onclick={() => {
						out.press('ours');
					}}
				>
					{#if out.what === 'ours'}<Amount fig={month.net} />{:else}{month.oursPct}{/if}
					{oursSaid(choice.page)}
				</button>
				<button
					type="button"
					class="hm-half"
					aria-pressed={out.what === 'owed'}
					data-testid={TestIDs.homeOwedHalf}
					onclick={() => {
						out.press('owed');
					}}
				>
					{#if out.what === 'owed'}<Amount fig={month.owed} /> owed{loansSaid(
							choice.page.loans,
							choice.at
						)}{:else}{month.owedPct} owed{/if}
				</button>
			</div>
			<span class="hm-two" aria-hidden="true" bind:this={out.split}>
				{#if out.away === 'owed'}
					<span class="hm-hollow" style:left="{(1 - month.owedShare) * 100}%"></span>
				{:else}
					<span class:hm-raised={out.what === 'owed' && !goes}>
						<i class="hm-owed-i" style:transform="translateX({(1 - month.owedShare) * 100}%)"></i>
					</span>
				{/if}
				<span class:hm-raised={out.what === 'ours'}>
					<i style:transform="translateX({-month.owedShare * 100}%)"></i>
				</span>
			</span>
		</div>
	{/if}

	<dl class="hm-stats" class:long={wide > 27} class:rows={wide > 38} style:--n={wide}>
		{#each total.stats as s (s.id)}
			<div data-testid={TestIDs.homeStat} data-stat={s.id}>
				<dt>{s.label}<small>{s.note}</small></dt>
				<dd><Amount fig={s.fig} /></dd>
			</div>
		{/each}
	</dl>
</div>
