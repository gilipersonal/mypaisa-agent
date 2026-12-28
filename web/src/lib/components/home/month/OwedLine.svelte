<script lang="ts">
	// What is owed, month by month, and the net worth beside it (MA-477 AC2 and AC3): the line falls as each loan is paid
	// off, its flat band the part with no end worked out, and sliding along it, a year's step or a loan's end takes the
	// whole page to that month. The path is drawn once for a document; a step moves only the cursor and the figures, so
	// thirty years of months slide as lightly as three. Under each figure is how far it has come from today, lit, and at
	// today what is on its way (MA-492). With no loan that ends there is no line, and words say why; with nothing owed,
	// that.
	import { resolve } from '$app/paths';
	import { onDestroy, tick, untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { scaleText } from '#lib/components/records/chart.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import type { HomeMonthRead } from '#lib/wealth/home.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import MonthSteps from './MonthSteps.svelte';
	import {
		LINE_ID,
		acrossAt,
		areaOf,
		clearing,
		datesThatFit,
		downAt,
		lengthOf,
		lineOf,
		monthSaid,
		shareSaid
	} from './panel.ts';
	import { rolled } from './rolled.svelte.ts';
	import { Slide, type Hand } from './slide.ts';

	let {
		choice,
		still,
		landed = $bindable()
	}: {
		choice: HomeChoice;
		/** The month is under a finger, a mouse or the keys: nothing rolls or glides. */
		still: boolean;
		/** The month a finger or a key kept. */
		landed: number | undefined;
	} = $props();
	const privacy = usePrivacy();

	const page = $derived(choice.page);
	const month = $derived(choice.month);
	const months = $derived(page.months);
	const line = $derived(page.debt === 'falls' ? page.line : undefined);
	const ends = $derived(clearing(page.loans));
	/** A flat part too thin to hold its own words. */
	const thin = $derived((line?.flatUp ?? 0) < 0.14);
	const longName = $derived(ends.some((loan) => loan.short.length > 12));
	const last = $derived(months.length - 1);
	/** The most characters the two figures take together: each is longest at one end of the line or the other. */
	const longest = $derived.by(() => {
		const most = (of: (m: HomeMonthRead) => number) =>
			Math.max(...[months[0], months.at(-1)].flatMap((m) => (m ? [of(m)] : [])));
		return most((m) => lengthOf(m.owed, privacy.on)) + most((m) => lengthOf(m.net, privacy.on));
	});
	const across = $derived(acrossAt(choice.at, last));
	let width = $state(0);
	/** A phone's plot, until the browser measures it. */
	const dates = $derived(line ? datesThatFit(line.xs, width || 300) : []);

	/* touch, mouse and keys */
	let hand = $state<Hand | undefined>();
	const slide = new Slide(
		() => choice,
		(by) => {
			hand = by;
			landed = by === 'mouse' ? undefined : choice.at;
		}
	);
	onDestroy(() => {
		slide.stop();
	});
	$effect(() => {
		if (landed !== undefined && choice.reading === undefined && choice.at !== landed) landed = undefined;
	});
	const hint = $derived(
		!choice.ahead ? 'Slide along the line' : hand === 'mouse' ? 'Click to keep it' : 'Let go to keep it'
	);

	/* the two figures: the month's own, or on their way to it */
	const shown = rolled(
		() => ({ currency: month.owed.currency, figures: [month.owed.amount, month.net.amount] }),
		() => still || privacy.on
	);
	/** Whether any month says how far the two have come (MA-492); the row then keeps its height at one that does not. */
	const lit = $derived(months.some((m) => m.owedChange !== undefined || m.netChange !== undefined));

	/* a month picked by a button, here or on a card, is said once; the slider says its own */
	let heard = $state<number | undefined>();
	let before = untrack(() => ({ choice, picked: choice.picked }));
	$effect(() => {
		const now = { choice, picked: choice.picked };
		untrack(() => {
			if (now.choice !== before.choice) heard = undefined;
			else if (now.picked !== before.picked) heard = landed === now.picked ? undefined : now.picked;
			before = now;
		});
	});
	const said = $derived.by(() => {
		const m = heard === undefined ? undefined : months[heard];
		return m ? monthSaid(page, m, privacy.on) : '';
	});

	async function back() {
		choice.today();
		await tick();
		// the button goes with the month, so the focus goes to the line
		document.getElementById(LINE_ID)?.focus({ preventScroll: true });
	}
</script>

{#snippet figures()}
	<dl
		class="hm-figs"
		class:long={month.owed.currency === 'INR'}
		class:lit-on={lit}
		class:lit-tall={longest > 20}
		style:--n={longest}
	>
		<div>
			<dt>{page.owedLabel}</dt>
			<dd data-testid={TestIDs.homeOwed}>
				<Amount fig={{ ...month.owed, amount: shown.figures[0] ?? month.owed.amount }} />
			</dd>
			{@render moved(month.owedChange)}
		</div>
		<div>
			<dt>{page.netLabel}</dt>
			<dd data-testid={TestIDs.homeNet}>
				<Amount fig={{ ...month.net, amount: shown.figures[1] ?? month.net.amount }} />
			</dd>
			{@render moved(month.netChange)}
		</div>
	</dl>
{/snippet}

{#snippet moved(change: Change | undefined)}
	{#if lit}
		<dd class="hm-lit">
			{#if change}<Lit {change} {still} />{/if}
		</dd>
	{/if}
{/snippet}

{#snippet debts()}
	<a class="hm-way" href={resolve('/debts')} data-testid={TestIDs.homeDebts}>
		<span>Debts</span><ChevronRight class="lc" aria-hidden="true" />
	</a>
{/snippet}

{#if line}
	<div class="hm-owed">
		<div class="hm-ctl">
			<MonthSteps {choice} named />
			{#if choice.kept}
				<button type="button" class="hm-back" data-testid={TestIDs.homeToday} onclick={back}>Back to today</button>
			{:else}
				<span class="hm-hint">{hint}</span>
			{/if}
		</div>
		{@render figures()}
		<div
			class="hm-plot"
			id={LINE_ID}
			role="slider"
			tabindex="0"
			aria-label="What is owed, month by month"
			aria-valuemin={0}
			aria-valuemax={last}
			aria-valuenow={choice.at}
			aria-valuetext={monthSaid(page, month, privacy.on)}
			data-testid={TestIDs.homeLine}
			bind:clientWidth={width}
			onpointerdown={slide.down}
			onpointermove={slide.move}
			onpointerup={slide.up}
			onpointercancel={slide.cancel}
			onpointerleave={slide.leave}
			onkeydown={slide.key}
		>
			<div class="hm-gone"><i style:transform="translateX({across - 100}%)"></i></div>
			<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
				{#each line.xs as x, i (i)}
					{#if x.at > 0}<path class="hm-grd" d="M{x.at * 100} 0V100" />{/if}
				{/each}
				{#each line.ys as y, i (i)}<path class="hm-grd" d="M0 {downAt(y.at)}H100" />{/each}
				<path class="hm-area" d={areaOf(months, line.flatUp)} />
				{#if line.flat}
					<path class="hm-band" d="M0 {downAt(line.flatUp)}H100V100H0Z" />
					<path class="hm-flat" d="M0 {downAt(line.flatUp)}H100" />
				{/if}
				<path class="hm-line" d={lineOf(months)} />
			</svg>
			{#each line.ys as y, i (i)}
				<span class="hm-amt" style:top="max(17px, {downAt(y.at)}%)" aria-hidden="true">{scaleText(y, privacy.on)}</span>
			{/each}
			{#if line.flat}
				<span
					class="hm-stays"
					class:low={thin}
					style:height={thin ? undefined : `${String(line.flatUp * 100)}%`}
					style:bottom={thin ? `${String(line.flatUp * 100)}%` : undefined}
					aria-hidden="true"
				>
					<span><Amount fig={line.flat} /> {line.flatText}</span>
				</span>
			{/if}
			{#each ends as loan (loan.id)}
				<i
					class="hm-dot"
					style:left="{acrossAt(loan.atMonth, last)}%"
					style:top="{downAt(months[loan.atMonth]?.up ?? 0)}%"
				></i>
			{/each}
			<div class="hm-cur" style:transform="translateX({across}%)">
				<i class="hm-rule" style:bottom="{line.flatUp * 100}%"></i>
				<div class="hm-up" style:transform="translateY({downAt(month.up)}%)"><i class="hm-knob"></i></div>
			</div>
		</div>
		<div class="hm-axis" aria-hidden="true">
			{#each dates as d, i (i)}
				<span style:left="min({d.at}%, calc(100% - {d.width}px))">{d.label}</span>
			{/each}
		</div>
		{#if line.flat}
			<p class="sr-only"><Amount fig={line.flat} /> {line.flatText}</p>
		{/if}
		<div
			class="hm-ends"
			class:two={longName}
			class:three={ends.length !== 4 && !longName}
			role="group"
			aria-label="When each loan is paid off"
		>
			{#each ends as loan (loan.id)}
				<button
					type="button"
					class:done={loan.atMonth <= choice.at}
					class:on={choice.ahead && loan.atMonth === choice.at}
					aria-label="{loan.short} paid off in {loan.endLabel}. See the page then."
					aria-pressed={choice.kept && choice.picked === loan.atMonth}
					data-testid={TestIDs.homeLoanEnd}
					data-month={loan.atMonth}
					onclick={() => {
						choice.pick(loan.atMonth);
					}}
				>
					<b>{loan.short}</b>
					<small>{loan.endLabel}</small>
				</button>
			{/each}
		</div>
		<div class="hm-foot">
			<p>
				<span class="hm-share">{shareSaid(page, month)}</span>
				<span class="hm-short">{line.clearShort}</span>
				<span class="hm-clear">{line.clearText}</span>
			</p>
			{@render debts()}
		</div>
		<p class="sr-only" role="status">{said}</p>
	</div>
{:else}
	<div class="hm-owed hm-word">
		{@render figures()}
		{#if page.debt === 'none'}
			<div class="hm-said">
				<span class="hm-tick"><Check class="lc" aria-hidden="true" /></span>
				<p>{page.noneText}</p>
			</div>
		{:else}
			<div class="hm-said">
				<i class="hm-dash" aria-hidden="true"></i>
				<p>{page.staysText}</p>
			</div>
		{/if}
		<div class="hm-foot">
			{#if page.debt !== 'none'}<p><span class="hm-share">{shareSaid(page, month)}</span></p>{/if}
			{@render debts()}
		</div>
	</div>
{/if}
