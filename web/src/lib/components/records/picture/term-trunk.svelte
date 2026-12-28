<script lang="ts">
	// A PPF as a trunk, shut (MA-489, 1a): what is in it today, the day it opens, and under it the days interest goes in,
	// with no amount, since next year's rate is not known. A finger along the days puts each year's in; the last opens it.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import type { TermDraw } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { arriveOnce, keyOf } from './steps-common.ts';
	import { GROUND, leavesOf, litLeaf, sameDay } from './term-days.ts';
	import TermLeaves from './term-leaves.svelte';

	let { draw, sheet, pic, masked }: DrawProps<TermDraw> = $props();
	const privacy = usePrivacy();
	const hidden = $derived(masked || privacy.on);

	const leaves = $derived(leavesOf(draw, sheet.picture));
	const lit = $derived(litLeaf(leaves, pic.lit));
	const last = $derived(leaves.at(-1));
	const ends = $derived(last?.what === 'end' ? last : undefined);
	const feeds = $derived(leaves.flatMap((l, i) => (l.brings === 'credit' && !l.done ? [i] : [])));
	const each = $derived(sameDay(feeds.flatMap((i) => leaves[i] ?? [])));
	const top = $derived(GROUND + (feeds.length > 0 ? 32 : 12));
	const bands = $derived(leaves.length <= 16 ? leaves.slice(1).map((_, i) => i + 1) : []);
	const within = $derived(keyOf(sheet.picture, ['in', 'now']));
	const held = $derived(pic.is('in') || pic.is('now'));

	function play(card: HTMLElement): (player: Player) => void {
		return (player) => {
			const snappy = 'cubic-bezier(0.3, 1.25, 0.5, 1)';
			const one = (name: string) => card.querySelector<HTMLElement>(name);
			player.move(one('.term-lid'), [{ transform: 'rotate(var(--lift))' }, { transform: 'none' }], 380, {
				delay: 120,
				easing: snappy
			});
			player.move(one('.term-bow'), [{ transform: 'translateY(-9px)' }, { transform: 'none' }], 240, {
				delay: 440,
				easing: snappy
			});
			const wait = Math.min(70, 480 / Math.max(1, leaves.length));
			card.querySelectorAll<HTMLElement>('.term-lf').forEach((leaf, i) => {
				player.move(leaf, [{ transform: 'perspective(400px) rotateX(-84deg)' }, { transform: 'none' }], 320, {
					delay: 200 + i * wait
				});
			});
			card.querySelectorAll<HTMLElement>('.term-int').forEach((slab, i) => {
				player.move(slab, [{ transform: 'translateY(22px)' }, { transform: 'none' }], 300, { delay: 320 + i * wait });
			});
		};
	}
</script>

<div
	class={['term term-ppf', { fed: feeds.length > 0 }]}
	style:--n={Math.max(1, leaves.length)}
	{@attach (card: HTMLElement) => arriveOnce(card, play(card))}
>
	<div
		class={['term-trunk', { on: held, 'is-open': ends !== undefined && lit === leaves.length - 1 }]}
		data-part="in"
		style:--y="{held || pic.is('whose') ? -5 : 0}px"
	>
		<div class="term-lid">
			{#each bands as i (i)}<i class="term-band" style:--i={i}></i>{/each}
		</div>
		<div class="term-body">
			{#each bands as i (i)}<i class="term-band" style:--i={i}></i>{/each}
			<div class="term-in"><b><Money fig={sheet.value} /></b><span>in it today</span></div>
			{#if ends}
				<div class="term-till"><span>Locked until</span><b>{ends.on.d} {ends.on.month} {ends.on.y}</b></div>
			{/if}
			{#if feeds.length > 0}<i class="term-tray"></i>{/if}
			<svg class="term-lock" viewBox="0 0 48 58" aria-hidden="true">
				<path class="term-bow" d="M13 28 V17 A11 11 0 0 1 35 17 V28" />
				<rect class="case" x="5" y="25" width="38" height="29" rx="6" />
				<path class="hole" d="M24 35 a3.6 3.6 0 0 1 2 6.6 V46 h-4 v-4.4 a3.6 3.6 0 0 1 2 -6.6 Z" />
			</svg>
		</div>
	</div>
	<i class="term-gnd"></i>
	{#each feeds as leaf (leaf)}
		<div
			class={['term-int', { on: leaf === lit || pic.is('rate'), few: leaves.length <= 5, many: leaves.length > 8 }]}
			aria-hidden="true"
			data-part="credit"
			style:--i={leaf}
			style:top="{top - 25}px"
			style:--y="{leaf <= lit ? -38 : pic.is('rate') ? -4 : 0}px"
		>
			<span>Interest</span>
		</div>
	{/each}
	<TermLeaves {leaves} {lit} {sheet} {pic} {hidden} {top} reach={GROUND + 4} lift={-4} />
	{#if leaves.length > 0}
		<span class="st-lab" style="left:0;top:{top + 50}px">
			{feeds.length === 0 ? 'Years to go' : each ? `Interest goes in each ${each}` : 'The days interest goes in'}
		</span>
	{/if}
	{#if ends}
		<b class="st-lab" style="right:0;top:{top + 50}px">Opens{leaves.length > 8 ? ` ${String(ends.on.y)}` : ''}</b>
	{/if}
	<Hit {pic} key={within} label="What is in it today" style="left:0;width:50%;top:12px;height:{GROUND - 12}px" />
	<Hit
		{pic}
		key={ends?.key ?? 'open'}
		label={ends ? `Locked until ${ends.label}` : 'When it opens'}
		style="right:0;width:50%;top:12px;height:{GROUND - 12}px"
	/>
</div>
