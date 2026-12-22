<script lang="ts">
	// One card of a wealth page: its title, the quiet words at the right, then its parts. Home's two chart cards
	// (MA-359; board Web v4 · Home charts) are cards of their own: each reads its own query, so it loads, fails and
	// empties by itself, and draws its whole card. So do Home's month cash flow, what moved net worth and where the
	// saving went (MA-95; boards MA-95 a 1a and b 2b).
	import CashFlowCard from '#lib/components/home/cards/CashFlowCard.svelte';
	import MovedCard from '#lib/components/home/cards/MovedCard.svelte';
	import SavingCard from '#lib/components/home/cards/SavingCard.svelte';
	import InvestedOwedCard from '#lib/components/home/charts/InvestedOwedCard.svelte';
	import OwnOweCard from '#lib/components/home/charts/OwnOweCard.svelte';
	import type { RecordCorrecting } from '#lib/components/correct/record-correcting.ts';
	import type { WealthCard } from '#lib/wealth/overview.ts';
	import Amount from './Amount.svelte';
	import CardParts from './CardParts.svelte';

	let {
		card,
		onStart,
		c
	}: {
		card: WealthCard;
		onStart?: ((id: string) => void) | undefined;
		/** Home's corrections in place (MA-201). */
		c?: RecordCorrecting | undefined;
	} = $props();
	const chart = $derived(
		card.parts.find(
			(p) =>
				p.kind === 'ownowe' ||
				p.kind === 'investedowed' ||
				p.kind === 'cashflow' ||
				p.kind === 'moved' ||
				p.kind === 'saving'
		)
	);
</script>

{#if chart?.kind === 'ownowe'}
	<OwnOweCard {card} view={chart.view} currency={chart.currency} {onStart} />
{:else if chart?.kind === 'investedowed'}
	<InvestedOwedCard {card} view={chart.view} currency={chart.currency} {onStart} />
{:else if chart?.kind === 'cashflow'}
	<CashFlowCard flow={chart.flow} />
{:else if chart?.kind === 'moved'}
	<MovedCard moved={chart.moved} />
{:else if chart?.kind === 'saving'}
	<SavingCard saving={chart.saving} />
{:else}
	<section class="mp-card cpad" aria-labelledby="card-{card.id}">
		<div class="ctl">
			<h2 id="card-{card.id}" class="mp-hl">{card.title}</h2>
			<span class="mp-foot mp-ink2">
				{#if card.asideFig}<Amount fig={card.asideFig} />{/if}
				{card.aside}
			</span>
		</div>
		<CardParts title={card.title} parts={card.parts} {onStart} {c} />
	</section>
{/if}
