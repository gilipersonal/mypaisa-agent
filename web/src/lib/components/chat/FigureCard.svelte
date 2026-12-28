<script lang="ts">
	// A figure from the engine (board 2a): never from the model. Its source sits under it. It is shown in the currency
	// the member reads every figure in, so it changes with the head's currency pill as Home and the Projection do: the
	// engine's own figure in that currency, which is Home's (MA-488), or the pounds at the day's rates (MA-213) on a card
	// that has none. A figure about a record or a page carries the saved Confirm card's foot row, "Open it on Home ›"
	// (MA-80 a1), which opens that page at the record.
	import { createQuery } from '@tanstack/svelte-query';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { ratesQuery } from '#lib/api/queries.ts';
	import type { FigureCard, Money } from '#lib/cards/kinds.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { shownIn } from '#lib/formatting/fx.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/flows.css';
	import '#lib/styles/basics.css';

	let {
		card,
		privacy = false,
		onTap
	}: { card: FigureCard; privacy?: boolean; onTap?: (action: CardAction) => void } = $props();
	const choice = useHeaderChoice();
	const source = useWealth();
	const rates = createQuery(() => ratesQuery(source));
	const body = $derived(card.body);
	const read = (of: { value: Money; each?: Money[] }) =>
		of.each?.find((m) => m.currency === choice.currency) ?? shownIn(of.value, choice.currency, rates.data);
	const shown = $derived(read(body));
	const before = $derived(body.was && read(body.was));
	/** MA-390 1c (t5): a figure that has to be converted waits for the day's rates in its own shape, never in pounds
	 * first and then changed. */
	const waiting = $derived([shown, before].some((m) => m !== undefined && m.currency !== choice.currency));
	const value = $derived(maskedMoney(shown.amount, shown.currency, privacy, { whole: true }));
	const was = $derived.by(() => {
		if (!body.was || !before) return '';
		return `It was ${maskedMoney(before.amount, before.currency, privacy, { whole: true })} ${body.was.why}`;
	});
</script>

{#snippet figure()}
	<span class="mp-over mp-ink2">{body.over}</span>
	{#if body.title}<span class="mp-hl">{body.title}</span>{/if}
	{#if waiting}
		<span class="mp-skel cc-fig-sk" aria-hidden="true"></span>
		<span class="sr-only">Reading the day’s rates…</span>
		{#if body.was}<span class="mp-skel cc-fig-sk sm" aria-hidden="true"></span>{/if}
	{:else}
		<span class="mp-num-l">{value}</span>
		{#if was}<span class="mp-foot mp-ink2">{was}</span>{/if}
	{/if}
{/snippet}

{#if body.link}
	<div class="cc">
		<div class="cc-fig">{@render figure()}</div>
		<button
			type="button"
			class="gf-link"
			data-testid={TestIDs.chatCardLink}
			onclick={() => {
				onTap?.(`go.${body.link?.page ?? ''}`);
			}}
		>
			{body.link.label}<ChevronRight class="lc" aria-hidden="true" />
		</button>
	</div>
{:else}
	<div class="cc cc-fig">{@render figure()}</div>
{/if}
<span class="aimeta">{body.source}</span>
