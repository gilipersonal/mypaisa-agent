<script lang="ts">
	// The credit card, where there is one (MA-496, 1d; `Cards.svelte` has several): not a loan, so it is no part of the range.
	// What is owed on it, its last statement, how that was paid and the next one, and its own page. The same facts stand in
	// the pop-up its raft opens.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Money from '#lib/components/records/Money.svelte';
	import RecIcon from '#lib/components/records/RecIcon.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import type { DebtsSummary } from '#lib/wealth/records.ts';
	import { saidOf } from '../card/credit.ts';
	import CreditCard from './CreditCard.svelte';

	let {
		card,
		facts,
		paper = false,
		phone = false
	}: {
		card: DebtOnPage;
		/** The page's own summary of its card. */
		facts: DebtsSummary['card'];
		/** On the page; else it stands in a pop-up, which has its title already. */
		paper?: boolean;
		phone?: boolean;
	} = $props();
	const uid = $props.id();
	const title = $derived(facts?.title ?? card.title);
	/** In credit nothing is "owed today", and no amount under nothing is said. */
	const now = $derived(saidOf(card.now, 'owed'));
	const lead = $derived(now.credit ? undefined : facts?.lead.replace(/\.$/, ''));
	const text = $derived(facts && !(now.credit && /^[-−]/.test(facts.text)) ? facts.text : undefined);
	const toneOf = (chip: { tone: string }) => (chip.tone === 'info' ? 'hold' : chip.tone);
</script>

{#snippet body()}
	<div class="dr-hb">
		<CreditCard name={title} who={card.who} />
		<div class="tx">
			<b class="big"><Money fig={now.fig} /></b>
			<span>
				{now.note}{#if facts?.aside}{` · ${facts.aside}`}{/if}
			</span>
			{#if lead && !(paper && phone)}<b class="ok">{lead}</b>{/if}
		</div>
	</div>
	{#if facts}
		{#if text}<p class="dr-say"><Words {text} /></p>{/if}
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
	<a class="dr-more" href={resolve('/debts/[id]', { id: card.id })}>
		<span>Open its page</span><ChevronRight class="lc" aria-hidden="true" />
	</a>
{/snippet}

{#if paper}
	<section class="dr-sec dr-paper dr-harb" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">{title}</h2>
			{#if phone}{#if lead}<span class="ok">{lead}</span>{/if}{:else}{@render onward()}{/if}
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
