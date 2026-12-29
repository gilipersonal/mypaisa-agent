<script lang="ts">
	// What we have, straight on the sky (MA-497, 3a): the total, the largest thing there is, the same total in another
	// currency a press away, and what is ours and what is owed at the month the sun is in, each with how far it moves by then
	// (MA-492). With a member's or a country's part picked it is that part's own, with a way back to the whole.
	import X from '@lucide/svelte/icons/x';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { ALL, type HomeChoice } from '../month/choice.svelte.ts';
	import { brief, lengthOf, oursSaid } from '../month/panel.ts';
	import { rolled } from '../month/rolled.svelte.ts';

	let {
		choice,
		still,
		cells = $bindable(),
		oncurrencies
	}: {
		choice: HomeChoice;
		/** A hand moves the month, so its figures are simply the new ones. */
		still: boolean;
		/** The two under the total: what stands over the picture ends with them. */
		cells?: HTMLElement | undefined;
		oncurrencies: () => void;
	} = $props();
	const privacy = usePrivacy();

	const page = $derived(choice.page);
	const month = $derived(choice.month);
	const part = $derived(choice.part && choice.part.id !== ALL ? choice.part : undefined);
	/** In the page's own currency, and one more a press away. */
	const total = $derived(page.total.figs.find((f) => f.currency === month.net.currency) ?? page.total.figs[0]);
	const other = $derived(page.total.figs.find((f) => f !== total));
	const figures = rolled(
		() => ({ currency: month.net.currency, figures: [month.net.amount, month.owed.amount] }),
		() => still || privacy.on
	);
	const ours = $derived(oursSaid(page));
	/** A member's by country, a country's by member. */
	const split = $derived(
		(part?.id.startsWith('country:') ? part.whose.members : part?.whose.countries)?.filter((b) => b.share > 0) ?? []
	);
	/** "by Oct 2045" or "on today": the arrow and its colour have said the rest. */
	const till = (change: Change) =>
		change.words?.replace(/^(?:more|less)(?: owed)? /, '').replace(/^than /, 'on ') ?? '';
	const bare = ({ words: _words, ...change }: Change): Change => change;
	/** A refetch that moves the total washes it (told by its pounds, which another currency leaves alone); a part picked
	 * only stands in its place. */
	const heading = $derived(part?.own.fig ?? total?.fig);

	let title: HTMLElement | undefined = $state();
</script>

{#snippet cell(id: string, label: string, fig: Fig, amount: string, change: Change | undefined)}
	<div class="hi-cell hi-c-{id}">
		<span class="hi-lb"><i></i>{label}</span>
		<b><Amount fig={{ ...fig, amount }} /></b>
		{#if change}
			<span class="hi-by"><Lit change={bare(change)} {still} /><span>{till(change)}</span></span>
		{/if}
	</div>
{/snippet}

<div class="hi-total">
	<div class="hi-lab">
		<h2 tabindex="-1" bind:this={title}>{part ? part.own.title : page.total.label}</h2>
		{#if part}
			<button
				type="button"
				class="hi-all"
				aria-label="Show all that is owned"
				data-testid={TestIDs.homeShowAll}
				onclick={() => {
					title?.focus({ preventScroll: true });
					choice.whole();
				}}
			>
				<X class="lc" aria-hidden="true" />All
			</button>
		{:else if other}
			<button
				type="button"
				class="hi-cur"
				aria-label="In other currencies"
				aria-haspopup="dialog"
				data-testid={TestIDs.homeCurrencies}
				onclick={oncurrencies}
			>
				{privacy.on ? maskedMoney(other.fig.amount, other.currency, true) : brief(other.fig.amount, other.currency)}
				<ChevronRight class="lc" aria-hidden="true" />
			</button>
		{/if}
	</div>
	{#if heading}
		<div
			class="hi-sum"
			style:--n={lengthOf(heading, privacy.on)}
			data-testid={TestIDs.homeTotal}
			use:moved={page.total.figs[0]?.fig.amount}
		>
			{#if part}<Amount fig={heading} />{:else}<CountUp fig={heading} />{/if}
		</div>
	{/if}
</div>
<div class="hi-two" bind:this={cells}>
	{#if part}
		{#each split as b (b.id)}
			<div class="hi-cell">
				<span class="hi-lb">{b.label} {b.pct}</span>
				<b><Amount fig={b.fig} /></b>
			</div>
		{/each}
	{:else}
		{@render cell(
			'ours',
			`${ours.charAt(0).toUpperCase()}${ours.slice(1)}${month.oursPct ? ` ${month.oursPct}` : ''}`,
			month.net,
			figures.figures[0] ?? month.net.amount,
			month.netChange
		)}
		{@render cell(
			'owed',
			`${page.owedLabel}${month.owedPct ? ` ${month.owedPct}` : ''}`,
			month.owed,
			figures.figures[1] ?? month.owed.amount,
			month.owedChange
		)}
	{/if}
</div>
