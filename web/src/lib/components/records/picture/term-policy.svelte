<script lang="ts">
	// A policy (MA-489, 1a): what it is worth today and what it pays at maturity as two columns, the sum assured as an
	// awning between them, and the premiums still to pay as a pile that empties on to its days as a finger passes them.
	// It is a certificate's drawing too, until its day.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import type { TermDraw } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { arriveOnce, figOf, isLong, many, saysFigs } from './steps-common.ts';
	import { columnsOf, GROUND, isDue, leavesOf, litLeaf, sameDay } from './term-days.ts';
	import TermLeaves from './term-leaves.svelte';

	let { draw, sheet, pic, masked }: DrawProps<TermDraw> = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const hidden = $derived(masked || privacy.on);

	const leaves = $derived(leavesOf(draw, sheet.picture));
	const lit = $derived(litLeaf(leaves, pic.lit));
	/** The leaves of the premiums still to pay, each with its slab; and every premium's own key. */
	const due = $derived(leaves.flatMap((l, i) => (isDue(l) ? [i] : [])));
	const premiums = $derived(due.flatMap((i) => leaves[i]?.days ?? []));
	/** How many are paid by the day that is lit, which may be inside a year. */
	const paid = $derived.by(() => {
		const at = premiums.indexOf(pic.lit ?? '');
		return at < 0 && lit >= 0 ? premiums.length : at + 1;
	});
	const folded = $derived(premiums.length > due.length);
	const tall = $derived(columnsOf(draw, due.length, hidden));
	const bare = $derived(due.length === 0 && tall.cover === undefined);
	const low = $derived(tall.now < 46);
	/** With the awning too low for the words to stand under, they go over it. */
	const over = $derived(
		tall.cover !== undefined && (tall.cover < 72 || (low && tall.cover - tall.now < 60)) ? tall.cover + 26 : undefined
	);

	const pays = $derived(figOf(sheet.picture, 'end', 'open') ?? saysFigs(sheet.picture, 'end')[0]);
	const also = $derived(saysFigs(sheet.picture, 'end').find((f) => f.currency !== pays?.currency));
	const cover = $derived(figOf(sheet.picture, 'cover') ?? saysFigs(sheet.picture, 'cover')[0]);
	/** What is left to pay once the lit premium is: the last amount in its sentence, after the premium itself. */
	const left = $derived.by(() => {
		if (paid === 0) return figOf(sheet.picture, 'premiums') ?? saysFigs(sheet.picture, 'premiums').at(-1);
		const figs = saysFigs(sheet.picture, premiums[paid - 1] ?? '');
		return figs.length > 1 ? figs.at(-1) : undefined;
	});
	const each = $derived(folded ? undefined : sameDay(due.flatMap((i) => leaves[i] ?? [])));
	const last = $derived(leaves.at(-1));

	/** Where a premium goes when it is paid: from its place in the pile to its own leaf. */
	const drop = (nth: number) => GROUND + 12 - (GROUND - 1 - (due.length - nth) * tall.slab);
	const fly = (leaf: number, nth: number) =>
		`translate(calc((var(--w) + var(--g)) * ${String(leaf)} - var(--px)), ${String(drop(nth))}px)`;

	function play(card: HTMLElement): (player: Player) => void {
		return (player) => {
			const one = (name: string) => card.querySelector<HTMLElement>(name);
			const up = [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(-60px 0 0 0)' }];
			player.move(one('.term-col.now'), up, 340);
			player.move(one('.term-roof'), [{ clipPath: 'inset(-2px 0 0 100%)' }, { clipPath: 'inset(-2px 0 0 0)' }], 460, {
				delay: 160
			});
			player.move(one('.term-col.then'), up, 480, { delay: 260 });
			card.querySelectorAll<HTMLElement>('.term-lf').forEach((leaf, i) => {
				player.move(leaf, [{ transform: 'perspective(400px) rotateX(-84deg)' }, { transform: 'none' }], 320, {
					delay: 60 + i * Math.min(40, 480 / leaves.length)
				});
			});
			card.querySelectorAll<HTMLElement>('.term-slab').forEach((slab, i, all) => {
				player.move(slab, [{ transform: fly(due[i] ?? i, i) }, { transform: 'none' }], 420, {
					delay: 260 + (all.length - 1 - i) * Math.min(40, 480 / all.length)
				});
			});
		};
	}
</script>

<div
	class={['term term-pol', { bare }]}
	style:--n={Math.max(1, leaves.length)}
	style:margin-top={over && low ? `${String(Math.max(0, over + 46 - GROUND))}px` : undefined}
	{@attach (card: HTMLElement) => arriveOnce(card, play(card))}
>
	{#if tall.cover !== undefined}
		<div
			class="term-roof"
			data-part="cover"
			style:--y="{pic.is('cover') ? -6 : 0}px"
			style:top="{GROUND - tall.cover}px"
			style:height="{tall.cover}px"
		>
			<i class="term-pole"></i>
			<svg class="term-awn" aria-hidden="true">
				<defs>
					<pattern id="{uid}-awn" width="24" height="16" patternUnits="userSpaceOnUse">
						<path class="a" d="M0 0H12V10A6 6 0 0 1 0 10Z" /><path class="b" d="M12 0H24V10A6 6 0 0 1 12 10Z" />
						<path class="c" d="M12 0V10A6 6 0 0 0 24 10V0M0 1H24" />
					</pattern>
				</defs>
				<rect width="100%" height="16" fill="url(#{uid}-awn)" />
			</svg>
		</div>
		<span
			class={['st-lab term-sign', { on: pic.is('cover') }]}
			style:top="{GROUND - tall.cover - 22}px"
			style:--y="{pic.is('cover') ? -9 : 0}px"
		>
			{#if cover}<b><Money fig={cover} /></b> assured{:else}Sum assured{/if}
			<span class="st-wide"> until it matures </span>
		</span>
	{/if}
	<div
		class={['term-col now', { on: pic.is('now'), low, snug: !low && tall.now < 56 }]}
		data-part="now"
		style:height="{tall.now}px"
		style:--y="{pic.is('now') || pic.is('whose') ? -6 : 0}px"
	>
		<div class="term-w" style:bottom={low ? `${String(Math.max(tall.now, over ?? 0))}px` : undefined}>
			<b class={{ long: isLong(sheet.value) }}><Money fig={sheet.value} /></b>
			<span>
				{#if draw.givenUp}<span class="st-wide">if given up</span>{/if}
				today
			</span>
		</div>
	</div>
	<div
		class={[
			'term-col then',
			{ on: lit >= 0 && lit === leaves.length - 1 && last?.what === 'end', open: tall.end === undefined }
		]}
		data-part="end"
		style:height="{tall.end ?? 96}px"
		style:--y="{(lit >= 0 && lit === leaves.length - 1) || pic.is('whose') ? -6 : 0}px"
	>
		<div class={['term-w', { up: tall.end !== undefined && tall.end < 72 }]}>
			{#if tall.end !== undefined && pays}
				<b class={{ long: isLong(pays) }}><Money fig={pays} /></b><span>at maturity</span>{#if also}<span>
						<Money fig={also} />
					</span>{/if}
			{:else}
				<b>At maturity</b><span>not on record</span>
			{/if}
		</div>
	</div>
	<i class="term-gnd"></i>
	{#each due as leaf, nth (leaf)}
		{@const gone = premiums.indexOf(leaves[leaf]?.key ?? '') < paid}
		<i
			class="term-slab"
			data-part="premium"
			style:top="{GROUND - 1 - (due.length - nth) * tall.slab}px"
			style:height="{Math.max(1.5, tall.slab - 1)}px"
			style:--t={due.length - 1 - nth}
			style:transform={gone
				? fly(leaf, nth)
				: `translateY(${String(pic.is('premiums') ? -(due.length - 1 - nth) * 1.5 - 2 : 0)}px)`}
		></i>
	{/each}
	{#if due.length > 0}
		<div class={['term-due', { on: pic.is('premiums') }]} style:bottom="calc(100% - {GROUND - (over ?? 0)}px)">
			{#if paid === premiums.length}
				<b>Nothing</b><span>left to pay</span>
			{:else}
				<b>
					{#if left}<Money fig={left} />{:else}{many(premiums.length - paid, 'premium')}{/if}
				</b>
				<span>
					left to pay{#if left}<span class="st-wide">, {many(premiums.length - paid, 'premium')}</span>{/if}
				</span>
			{/if}
		</div>
	{/if}
	<TermLeaves
		{leaves}
		{lit}
		{sheet}
		{pic}
		{hidden}
		top={GROUND + 12}
		reach={GROUND + 4}
		lift={lit === leaves.length - 1 ? 4 : 0}
	/>
	{#if due.length > 0}
		<span class="st-lab" style="left:0;top:{GROUND + 62}px">
			{each ? `A premium each ${each}` : `The premiums to pay${folded ? ', by year' : ''}`}
		</span>
	{/if}
	{#if due.length === 0 && leaves.length > 8}
		<span class="st-lab st-thin" style="left:0;top:{GROUND + 62}px">{leaves[0]?.on.y}</span>
	{/if}
	{#if last?.what === 'end'}
		<b class="st-lab" style="right:0;top:{GROUND + 62}px">Matures{leaves.length > 8 ? ` ${String(last.on.y)}` : ''}</b>
	{/if}
	<Hit
		{pic}
		key="now"
		label="What it is worth today"
		style="left:0;width:{bare ? 50 : 26}%;top:{GROUND - Math.max(48, tall.now)}px;height:{Math.max(48, tall.now)}px"
	/>
	{#if tall.cover !== undefined}
		<Hit
			{pic}
			key="cover"
			label="The sum assured"
			style="left:26%;width:47%;height:46px;top:{GROUND - tall.cover - 24}px"
		/>
	{/if}
	{#if due.length > 0}
		{@const high = Math.min(56, Math.max(44, (tall.cover ?? 100) - 26))}
		<Hit
			{pic}
			key="premiums"
			label="Still to pay: {many(premiums.length, 'premium')}"
			style="left:26%;width:47%;height:{high}px;top:{GROUND - high - (over ?? 0)}px"
		/>
	{/if}
	<Hit
		{pic}
		key={last?.what === 'end' ? last.key : 'end'}
		label="What it pays at maturity"
		style="right:0;width:{bare ? 50 : 26}%;top:{GROUND - Math.max(96, tall.end ?? 0)}px;height:{Math.max(
			96,
			tall.end ?? 0
		)}px"
	/>
</div>
