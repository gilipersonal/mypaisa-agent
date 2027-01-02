<script lang="ts">
	// What there is, straight on the sky (MA-504, h1): the total, the largest thing on the page, and the same total in
	// another currency a press away. What is ours of it and what is owed stand on the boards beside the house. With a
	// member's or a country's part picked it is that part's own, split the other way, with a way back to the whole.
	import X from '@lucide/svelte/icons/x';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { brief, lengthOf } from '../month/panel.ts';
	import Short from './Short.svelte';

	let {
		choice,
		part,
		sum = $bindable(),
		oncurrencies
	}: {
		choice: HomeChoice;
		/** The member or country picked. */
		part: HomePick | undefined;
		/** The figure itself, which no board may lie on. */
		sum?: HTMLElement | undefined;
		oncurrencies: () => void;
	} = $props();
	const privacy = usePrivacy();

	const page = $derived(choice.page);
	const total = $derived(page.total.figs.find((f) => f.currency === choice.month.net.currency) ?? page.total.figs[0]);
	const other = $derived(page.total.figs.find((f) => f !== total));
	const heading = $derived(part?.own.fig ?? total?.fig);
	/** A member's by country, a country's by member. */
	const split = $derived(
		(part?.id.startsWith('country:') ? part.whose.members : part?.whose.countries)?.filter((b) => b.share > 0) ?? []
	);
	let title: HTMLElement | undefined = $state();
</script>

<div class="hh-lab">
	<h2 tabindex="-1" bind:this={title}>{part ? part.own.title : page.total.label}</h2>
	{#if part}
		<button
			type="button"
			class="hh-pill hh-all"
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
			class="hh-pill"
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
		class="hh-sum"
		style:--n={lengthOf(heading, privacy.on)}
		data-testid={TestIDs.homeTotal}
		bind:this={sum}
		use:moved={page.total.figs[0]?.fig.amount}
	>
		{#if part}<Amount fig={heading} />{:else}<CountUp fig={heading} />{/if}
	</div>
{/if}
{#if split.length > 0}
	<p class="hh-split">
		{#each split as b (b.id)}<span>{b.label} {b.pct} <b><Short fig={b.fig} /></b></span>{/each}
	</p>
{/if}
