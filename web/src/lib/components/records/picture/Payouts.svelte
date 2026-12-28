<script lang="ts">
	// An MIS as a wall calendar (MA-489, 1a): a year to a row, a leaf a payout. A payout that is in has had its leaf torn
	// off: the stub stays, and what the year has paid shows where the leaves hung. What was put in is one block under all
	// of it, and its end stands up as the last leaf, the day it comes back.
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import type { PayoutsDraw } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { A_ROW, leavesOf, rowsOf } from './payouts-leaves.ts';
	import { arriveOnce, counted, figOf, many, partsOf, saysFigs } from './steps-common.ts';

	// nothing here is as long or as tall as an amount, so with amounts hidden only the words change
	let { draw, sheet, pic }: DrawProps<PayoutsDraw> = $props();

	const leaves = $derived(leavesOf(draw));
	const rows = $derived(rowsOf(leaves, draw.paid));
	const last = $derived(leaves.length - 1);
	const back = $derived(leaves[last] && partsOf(leaves[last].day));
	const put = $derived(figOf(sheet.picture, 'back', 'in') ?? sheet.value);

	const year = $derived(pic.lit?.startsWith('year:') ? Number(pic.lit.slice(5)) : -1);
	const every = $derived(pic.is('all') || pic.is('month'));
	const whole = $derived(pic.is('back') || pic.is('in') || pic.is('whose'));

	function play(card: HTMLElement): (player: Player) => void {
		return (player) => {
			// the months that are in turn over, one after another, as they did
			const flaps = [...card.querySelectorAll<HTMLElement>('.cal-leaf.flap')];
			const each = Math.min(24, 700 / Math.max(1, flaps.length));
			flaps.forEach((flap, i) => {
				player.move(flap, [{ transform: 'none' }, { transform: 'rotateX(100deg)' }], 300, {
					delay: 120 + i * each,
					easing: 'cubic-bezier(0.4, 0, 0.6, 1)'
				});
			});
			card.querySelectorAll<HTMLElement>('.cal-in').forEach((sum, i) => {
				player.move(sum, [{ opacity: 0 }, { opacity: 1 }], 160, {
					delay: 380 + Math.min(flaps.length, (i + 1) * A_ROW) * each
				});
			});
			const lift = [{ transform: 'none' }, { transform: 'translateY(-5px)', offset: 0.5 }, { transform: 'none' }];
			player.move(card.querySelector<HTMLElement>('.cal-leaf.next'), lift, 300, { delay: 620 });
			const wipe = [{ clipPath: 'inset(-44px 100% 0 0)' }, { clipPath: 'inset(-44px 0 0 0)' }];
			player.move(card.querySelector<HTMLElement>('.cal-slab'), wipe, 700);
		};
	}
</script>

{#snippet month(day: string)}
	{@const { month: name } = partsOf(day)}
	<span>{name.slice(0, 1)}<span class="st-wide">{name.slice(1)}</span></span>
{/snippet}

<div class="st-box" data-draw={draw.kind}>
	<div
		class={['cal', { ten: rows.length > 9 }]}
		style:--rows={rows.length}
		{@attach (card: HTMLElement) => arriveOnce(card, play(card))}
	>
		{#each rows as row, i (row.from)}
			{@const end = row.leaves.at(-1)}
			{@const n = row.leaves.length}
			{@const sum = saysFigs(sheet.picture, `year:${String(i)}`)[0]}
			<div class="cal-row">
				<span class="cal-yr">
					<b>Year {i + 1}</b>
					{#if end}{@const to = partsOf(end.day)}<span class="st-wide mp-ink2">to {to.month} {to.y}</span>{/if}
				</span>
				<div class={['cal-pad', { back: row.paid > 0 && (year === i || every || pic.is('paid')) }]} aria-hidden="true">
					<i class="cal-bind"></i>
					{#if row.paid > 0}
						<span class="cal-in">
							{#if sum}<b><Money fig={sum} /></b>{:else}<b>{counted(row.paid)}</b>{/if} paid
						</span>
					{/if}
					{#each row.leaves as leaf, k (k)}
						{@const at = row.from + k}
						<span class="cal-c" style:--n={k}>
							{#if at < draw.paid && at !== last}
								<i class="cal-stub s{(k * 5 + i * 2) % 3}"></i>
								<span class="cal-leaf flap" style:--i={k + (i ? 4 : 0)}>{@render month(leaf.day)}</span>
							{:else if at === draw.next && at !== last}
								<span class={['cal-leaf next', { on: pic.is('next') }]} data-part="next">
									{@render month(leaf.day)}<b>{partsOf(leaf.day).d}</b>
								</span>
							{:else if at !== last}
								<span class="cal-leaf due">{@render month(leaf.day)}</span>
							{/if}
						</span>
					{/each}
					{#if draw.next !== undefined && draw.next >= row.from + 2 && draw.next < row.from + n && draw.next !== last}
						<span class="cal-nx" style:--b={draw.next - row.from}>Next</span>
					{/if}
					{#if row.paid > 0}
						<i class={['cal-ring', { on: pic.is('paid') }]} style:--a="0" style:--b={row.paid}></i>
					{/if}
					{#if row.paid < n}
						<i class={['cal-ring', { on: pic.is('come') }]} style:--a={row.paid} style:--b={n}></i>
					{/if}
					<i class={['cal-ring', { on: year === i || every }]} style:--a="0" style:--b={n}></i>
				</div>
			</div>
		{/each}
		<div class={['cal-slab', { on: whole }]} data-part="back" style:--last={Math.max(0, last) % A_ROW}>
			{#if leaves[last]}<span class="cal-tab" aria-hidden="true">{@render month(leaves[last].day)}</span>{/if}
			<span><b><Money fig={put} /></b> put in<span class="st-wide">, and never touched</span></span>
			{#if back}
				<span>
					<span class="st-wide">comes back whole on</span><span class="st-thin">back</span>
					{back.d}
					{back.month}
					{back.y}
				</span>
			{/if}
		</div>
		{#each rows as row, i (row.from)}
			<Hit
				{pic}
				key="year:{i}"
				label="Year {i + 1}: {counted(row.paid)} of {many(row.leaves.length, 'payout')} paid"
				style="left:0;width:100%;height:44px;top:{i * 44}px"
			/>
		{/each}
		{#if draw.next !== undefined && draw.next < last}
			{@const k = draw.next % A_ROW}
			<Hit
				{pic}
				key="next"
				label="The next payout, {leaves[draw.next]?.label ?? ''}"
				style="height:44px;top:{Math.floor(draw.next / A_ROW) *
					44}px;width:max(44px, var(--c));left:calc(var(--l) + {k} * (var(--c) + 3px) + var(--c) / 2 - max(44px, var(--c)) / 2)"
			/>
		{/if}
		<Hit
			{pic}
			key="back"
			label="What was put in, and the day it comes back"
			style="left:0;width:100%;bottom:-8px;height:44px"
		/>
	</div>
</div>
