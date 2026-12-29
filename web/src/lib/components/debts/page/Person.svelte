<script lang="ts">
	// One member's debts alone (MA-496): their own range on a scale of its own, each of their debts with their part of it, and
	// the way to the whole page as theirs.
	import { resolve } from '$app/paths';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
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
	const to = $derived(member.part?.to);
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
	<ul class="dr-rows">
		{#each lines as line (line.label)}
			{@const loan = loanOf(line.to)}
			<li>
				{#if loan}
					<a class="dr-row {tint(loan.look)}" href={resolve('/debts/[id]', { id: loan.id })}>
						<span class="ic"><Isle {...loan.look} size={52} /></span>
						<span class="tx"><b>{line.label}</b><span><Terms debt={loan} until={untilOf(loan)} /></span></span>
						<span class="am">
							{#if line.fig}<b><Money fig={line.fig} /></b>{/if}
						</span>
					</a>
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
	</ul>
{:else}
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
