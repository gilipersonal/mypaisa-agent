<script lang="ts">
	// The credit card (MA-496, 1d): not a loan, so it is no part of the range. What is owed on it, its last statement, how that
	// was paid and the next one, and its own page. The same facts stand in the pop-up its raft opens.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Money from '#lib/components/records/Money.svelte';
	import RecIcon from '#lib/components/records/RecIcon.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import type { DebtsSummary } from '#lib/wealth/records.ts';
	import CreditCard from './CreditCard.svelte';

	let {
		card,
		facts,
		more = 0,
		paper = false,
		phone = false,
		onall
	}: {
		card: DebtOnPage;
		/** The page's own summary of its card. */
		facts: DebtsSummary['card'];
		/** How many cards there are beside it. */
		more?: number;
		/** On the page; else it stands in a pop-up, which has its title already. */
		paper?: boolean;
		phone?: boolean;
		onall?: () => void;
	} = $props();
	const uid = $props.id();
	const title = $derived(facts?.title ?? card.title);
	const lead = $derived(facts?.lead.replace(/\.$/, ''));
	const toneOf = (chip: { tone: string }) => (chip.tone === 'info' ? 'hold' : chip.tone);
</script>

{#snippet body()}
	<div class="dr-hb">
		<CreditCard name={title} who={card.who} />
		<div class="tx">
			<b class="big"><Money fig={card.now} /></b>
			<span>
				owed{#if facts?.aside}{` · ${facts.aside}`}{/if}
			</span>
			{#if lead && !(paper && phone)}<b class="ok">{lead}</b>{/if}
		</div>
	</div>
	{#if facts}
		<p class="dr-say"><Words text={facts.text} /></p>
		<ul class="dr-st">
			{#each facts.rows as r (r.id)}
				<li>
					{#if !paper}<RecIcon name={r.icon} />{/if}
					<span class="tx"><b><Words text={r.title} /></b><span><Words text={r.note} /></span></span>
					{#if r.fig}<b class="fg"><Money fig={r.fig} /></b>{:else if r.text}<b class="fg">{r.text}</b>{/if}
					{#if r.chip && !paper}<span class="mp-chip chip-s mp-{toneOf(r.chip)}">
							{r.chip.text}
						</span>{/if}
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

{#snippet onward()}
	{#if more > 0 && onall}
		<button type="button" class="dr-more" onclick={onall}><span>Show all {String(more + 1)} cards</span></button>
	{:else}
		<a class="dr-more" href={resolve('/debts/[id]', { id: card.id })}>
			<span>Open its page</span><ChevronRight class="lc" aria-hidden="true" />
		</a>
	{/if}
{/snippet}

{#if paper}
	<section class="dr-sec dr-paper dr-harb" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">{title}</h2>
			{#if phone}{#if facts}<span class="ok">{lead}</span>{/if}{:else}{@render onward()}{/if}
		</div>
		{@render body()}
		{#if phone}{@render onward()}{/if}
	</section>
{:else}
	{@render body()}
	{#if facts?.foot}<p class="dr-foot">{facts.foot}</p>{/if}
	<a class="dr-open" href={resolve('/debts/[id]', { id: card.id })}>
		<span>Open its page</span><ChevronRight class="lc" aria-hidden="true" />
	</a>
{/if}
