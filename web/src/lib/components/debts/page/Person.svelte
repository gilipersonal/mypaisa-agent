<script lang="ts">
	// One member's debts alone (MA-496): their own range on a scale of its own, each of their debts with their part of it, and
	// the way to the whole page as theirs.
	import { resolve } from '$app/paths';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { inCredit, saidOf } from '../card/credit.ts';
	import Isle from '../isle/Isle.svelte';
	import Small from '../ridge/Small.svelte';
	import { highest, type Member } from './members.ts';
	import Terms from './Terms.svelte';
	import { tint } from '../bits/tint.ts';
	import { untilOf } from './order.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, member, onview }: { walk: Walk; member: Member; onview: (view: string) => void } = $props();
	const privacy = usePrivacy();
	let wide = $state(0);
	const lines = $derived(member.part?.lists.flatMap((l) => (l.kind === 'rows' ? l.lines : [])) ?? []);
	const loanOf = (to: (typeof lines)[number]['to']) => (to && 'record' in to ? walk.find(to.record) : undefined);
	/** A card is no loan, but it is theirs, and has a page. */
	const cardOf = (to: (typeof lines)[number]['to']) =>
		to && 'record' in to ? walk.cards.find((c) => c.id === to.record) : undefined;
	/** The api's lines are of what is owed. A card in credit is not, and is why they come to less than the lines do. */
	const credits = $derived(
		walk.cards.filter((c) => inCredit(c.now) && c.owners.length === 1 && c.owners[0] === member.part?.id)
	);
	const to = $derived(member.part?.to);
	const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
</script>

<p class="dr-say first">
	<b><Money fig={member.row.month} /></b> a month · <b><Money fig={member.row.interest} /></b> interest left
</p>
{#if member.sheets.length > 0}
	<div class="dr-mine" bind:clientWidth={wide}>
		{#if wide > 0}
			<Small
				t={walk.t}
				sheets={member.sheets}
				width={wide}
				height={128}
				most={privacy.on ? 1 : highest([member], walk)}
				hidden={privacy.on}
				sun
			/>
		{/if}
	</div>
{/if}
{#snippet carded(card: DebtOnPage, name: string, fig: Fig | undefined, note?: string)}
	<a class="dr-row" href={resolve('/debts/[id]', { id: card.id })}>
		<span class="ic"><Isle what="credit_card" tone={card.tone} nth={0} size={52} /></span>
		<span class="tx">
			<b>{name}</b><span class="dr-terms"><span>{card.who}</span> <span>{lower(untilOf(card))}</span></span>
		</span>
		<span class="am">
			{#if fig}<b><Money {fig} /></b>{/if}{#if note}<span>{note}</span>{/if}
		</span>
	</a>
{/snippet}
{#if lines.length + credits.length > 0}
	<ul class="dr-rows">
		{#each lines as line, i (`${line.label} ${String(i)}`)}
			{@const loan = loanOf(line.to)}
			{@const card = cardOf(line.to)}
			<li>
				{#if loan}
					<a class="dr-row {tint(loan.look)}" href={resolve('/debts/[id]', { id: loan.id })}>
						<span class="ic"><Isle {...loan.look} size={52} /></span>
						<span class="tx"><b>{line.label}</b><span><Terms debt={loan} until={untilOf(loan)} /></span></span>
						<span class="am">
							{#if line.fig}<b><Money fig={line.fig} /></b>{/if}
						</span>
					</a>
				{:else if card}
					{@render carded(card, line.label, line.fig)}
				{:else}
					<div class="dr-row">
						<span class="ic"></span>
						<span class="tx"><b>{line.label}</b></span>
						<span class="am">
							{#if line.fig}<b><Money fig={line.fig} /></b>{/if}
						</span>
					</div>
				{/if}
			</li>
		{/each}
		{#each credits as card (card.id)}
			{@const now = saidOf(card.now)}
			<li>{@render carded(card, card.title, now.fig, now.note)}</li>
		{/each}
	</ul>
{:else if member.sheets.length === 0}
	<p class="dr-say">No debt is in {member.row.label}’s name.</p>
{/if}
{#if member.part?.open && to && 'view' in to}
	{@const view = to.view}
	<button
		type="button"
		class="dr-open plain"
		onclick={() => {
			onview(view);
		}}
	>
		{member.part.open}
	</button>
{/if}
