<script lang="ts">
	// The household's cards where it has more than one (MA-496, 1d): each on its own line with its own holder, what is owed on
	// it and when its next bill falls due, and each the way to its own page. The page's summary is of one card alone, so
	// nothing of it is said here. Three on the page, and every one of them over it.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import { saidOf } from '../card/credit.ts';
	import { inOrder } from '../facts.ts';
	import CreditCard from './CreditCard.svelte';
	import { sayDay } from './months.ts';

	let {
		cards,
		as,
		phone = false,
		onall
	}: {
		cards: readonly DebtOnPage[];
		/** A paper of the page with its own title; the first few alone; or all of them, over the page. */
		as: 'paper' | 'few' | 'all';
		phone?: boolean;
		onall?: () => void;
	} = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const KEPT = 3;
	const every = $derived(inOrder(cards, privacy.on));
	const some = $derived(as === 'all' ? every : every.slice(0, KEPT));
</script>

{#snippet rows()}
	<ul class="dr-ones">
		{#each some as card, i (card.id)}
			{@const now = saidOf(card.now, 'owed')}
			<li>
				<a class="dr-one" href={resolve('/debts/[id]', { id: card.id })}>
					<CreditCard small nth={i} />
					<span class="tx">
						<b>{card.by === undefined ? card.title : `${card.title} · ${card.by}`}</b>
						<span class="ln">
							<span>{card.who}</span>
							{#if card.next}<span class="nowrap">next bill {sayDay(card.next.day)}</span>{/if}
						</span>
					</span>
					<span class="am">
						<b><Money fig={now.fig} /></b>
						<!-- hidden, a card in credit is told from no other -->
						{#if !privacy.on}<span>{now.note}</span>{/if}
					</span>
					<ChevronRight class="lc" aria-hidden="true" />
				</a>
			</li>
		{/each}
	</ul>
{/snippet}
{#snippet more()}
	{#if every.length > some.length && onall}
		<button type="button" class="dr-more" onclick={onall}><span>Show all {String(every.length)} cards</span></button>
	{/if}
{/snippet}

{#if as === 'paper'}
	<section class="dr-sec dr-paper dr-fleet-of" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">The cards</h2>
			{#if !phone}{@render more()}{/if}
		</div>
		{@render rows()}
		{#if phone}{@render more()}{/if}
	</section>
{:else}
	{@render rows()}
	{@render more()}
{/if}
