<script lang="ts">
	// A flat being built (MA-489, 1a): an elevation with a floor to each owner, the whole way across. What is owned is
	// solid; the end the bank has lent is still in scaffolding, and that loan is in the ground under it, what is drawn of
	// it solid and what is not in outline. Then the months to the handover. A What if moves how much of it is owned.
	// With amounts hidden the whole flat is one wall: what is owned and owed is not told apart.
	import KeyRound from '@lucide/svelte/icons/key-round';
	import { onDestroy, untrack } from 'svelte';
	import { Player, browserLeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
	import type { FlatDraw } from '#lib/wealth/picture.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Cut from './home-cut.svelte';
	import { factOf, partWord, saidShare, spokenFig, triedOf, whenSeen, within } from './home-draw.ts';
	import { flatSigns, loanBar, monthBoxes, polesOf, pressesOf, storeysOf, windowsOf } from './home-flat.ts';
	import Hit from './Hit.svelte';
	import { many } from './steps-common.ts';

	let { draw, sheet, pic, masked }: DrawProps<FlatDraw> = $props();

	let width = $state(700);
	const stop = $derived(masked ? undefined : pic.stop);
	const owed = $derived(masked ? 0 : within(draw.owed ?? 0));
	const split = $derived(owed > 0);
	/** What of it is owned: the record's, or at the value a What if tries. */
	const own = $derived.by(() => {
		if (!split) return 1;
		const [value, owned] = stop?.heights ?? [];
		return value !== undefined && owned !== undefined && value > 0 ? within(owned / value) : 1 - owed;
	});
	const bar = $derived(split && draw.drawn !== undefined ? loanBar(owed, draw.drawn) : undefined);
	const boxes = $derived(draw.months === undefined ? [] : monthBoxes(draw.months));

	const floors = $derived(
		draw.owners.map((owner, i) => {
			const storeys = storeysOf(masked ? 1 / draw.owners.length : owner.share);
			return {
				owner,
				storeys,
				windows: windowsOf(storeys),
				poles: polesOf(storeys, owed, i === 0, i === draw.owners.length - 1)
			};
		})
	);
	const storeys = $derived(
		Math.max(
			floors.reduce((n, f) => n + f.storeys, 0),
			1
		)
	);
	/** Where a floor starts, 0 to 1 of the flat, and how much of it it is. */
	const placed = $derived(
		floors.map((f, i) => ({
			from: floors.slice(0, i).reduce((n, g) => n + g.storeys, 0) / storeys,
			part: f.storeys / storeys
		}))
	);
	/** The flat's height, px: a taller one with more owners than have 44 px each, and then each has that to press. */
	const tall = $derived(Math.max(width < 600 ? 126 : 164, floors.length * 44));
	const presses = $derived(
		pressesOf(
			placed.map((p) => p.part),
			44 / tall
		)
	);
	/** How far off the handover is; nothing once its month is here. */
	const away = $derived(draw.months ? many(draw.months, 'month') : undefined);
	const longest = $derived(Math.max(...draw.owners.map((o) => o.name.length), 0));
	const signs = $derived(flatSigns(width, own, { tags: 38 + longest * 7.5, half: stop ? 50 : 37 }));
	const tried = $derived({ own: triedOf(stop, 'own') });
	const loan = $derived(factOf(sheet, 'loan')?.fig);
	/** The whole loan and what is not drawn of it, where the figures round the picture say them. */
	const sanctioned = $derived(masked ? undefined : factOf(sheet, 'drawn'));
	const whole = $derived(sanctioned?.lights?.[0] === 'drawn' ? sanctioned.fig : undefined);
	/** Whether the whole loan has room to be named beside its bar; else it is named on a line under it. */
	const beside = $derived(
		bar !== undefined &&
			whole !== undefined &&
			(1 - bar.sanctioned) * width > Math.max(74, spokenFig(whole, false).length * 7.8) + 6
	);

	const one = $derived(draw.owners.findIndex((_, i) => pic.is(`owner:${String(i)}`)));
	const px = (n: number) => `${String(Math.round(n * 10) / 10)}px`;
	const pc = (n: number) => `${String(Math.round(n * 1e4) / 100)}%`;
	const floorLift = (i: number) => {
		if (pic.is('value')) return -7;
		if (pic.is('each')) return (i - draw.owners.length + 1) * 6;
		return one < 0 || i > one ? 0 : i === one ? -5 : -10;
	};
	/** A place over the flat for a press: `from` and `to` across it, `low` and `high` down it. */
	const over = (from: string, w: string, low: number, high: number) =>
		`left:${from};width:${w};top:calc(var(--fl-top) + var(--fl-h) * ${String(low)} - 1px);height:calc(var(--fl-h) * ${String(high - low)} + 2px);z-index:5`;

	const player = new Player(browserLeavesEnv());
	onDestroy(() => {
		player.stop();
	});
	let box: HTMLElement | undefined = $state();
	$effect(() => {
		// another record plays its own arrival
		if (!sheet.id || !box) return;
		const node = box;
		return whenSeen(player.env, node, () => {
			untrack(() => {
				play(node);
			});
		});
	});
	/** It is built once: the floors from the ground up, then what is owned and owed, the loan, and the months to go. */
	function play(node: HTMLElement) {
		player.stop();
		const all = (name: string) => [...node.querySelectorAll<HTMLElement>(name)];
		const drop = [
			{ transform: 'translateY(-16px)', opacity: 0 },
			{ transform: 'none', opacity: 1 }
		];
		const count = floors.length;
		all('.fl-floor').forEach((floor, i) => {
			player.move(floor, drop, 320, { delay: (count - 1 - i) * 120 });
		});
		const then = count * 120;
		all('.fl-sign').forEach((sign, i) => {
			player.move(sign, [{ opacity: 0 }, { opacity: 1 }], 280, { delay: then + i * 90 });
		});
		all('.fl-bar').forEach((part, i) => {
			player.move(part, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 380, { delay: then + 80 + i * 120 });
		});
		all('.fl-months i').forEach((month, i) => {
			player.move(month, [{ opacity: 0 }, { opacity: 1 }], 160, { delay: 240 + i * 14 });
		});
	}
</script>

<div class="fl-box">
	<div class="fl-pic" data-draw={draw.kind} style:--fl-h="{tall}px" bind:clientWidth={width} bind:this={box}>
		<div class="fl-flat">
			{#each floors as f, i (i)}
				{@const spot = placed[i] ?? { from: 0, part: 1 }}
				<div
					class="fl-floor fl-part"
					class:on={one === i}
					data-part="owner:{i}"
					style:top={pc(spot.from)}
					style:height="calc({pc(spot.part)} - 2px)"
					style:--y={px(floorLift(i))}
				>
					<div class="fl-wall fl-part" data-part="own" style:--y={px(pic.is('own') ? -7 : 0)}>
						<Cut from={0} to={own}>
							<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
								<rect class="wall" width="300" height="100" />
								{#each f.windows as w, n (n)}<rect class="win" x={w.x} y={w.y} width={w.w} height={w.h} />{/each}
							</svg>
						</Cut>
					</div>
					{#if split}
						<div
							class="fl-wall fl-lent fl-part"
							class:first={i === 0}
							data-part="loan"
							style:--y={px(pic.is('loan') ? -7 : 0)}
						>
							<Cut from={own} to={1}>
								<div class="fl-frame">
									<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
										<path class="pole" d={f.poles.thick} />
										<path class="pole thin" d={f.poles.thin} />
									</svg>
								</div>
								<i class="fl-end" style:transform="translateX({pc(own)})"></i>
							</Cut>
						</div>
					{/if}
					<span class="fl-who" class:right={!signs.tagsLeft} style:--y={px(pic.is('own') ? -7 : 0)}>
						{f.owner.name}
					</span>
				</div>
			{/each}
			{#if split && own > 0.001}
				<div class="fl-at" style:transform="translateX({px(signs.own)})">
					<div
						class="fl-sign fl-own fl-part"
						class:on={pic.is('own')}
						class:off={pic.is('done')}
						data-say="own"
						style:--y={px(pic.is('own') || pic.is('value') ? -7 : 0)}
					>
						Owned<b>
							{#if tried.own?.fig}<Money fig={tried.own.fig} />{:else}{saidShare(sheet, 'own', draw.owned ?? 0)}{/if}
						</b>
					</div>
				</div>
			{/if}
			{#if split}
				<div class="fl-at" style:transform="translateX({px(signs.loan)})">
					<div
						class="fl-sign fl-part"
						class:on={pic.is('loan')}
						class:off={pic.is('done')}
						data-say="loan"
						style:--y={px(pic.is('loan') || pic.is('value') ? -7 : 0)}
					>
						Loan<b>
							{#if stop && loan}<Money fig={loan} />{:else}{saidShare(sheet, 'loan', draw.owed ?? 0)}{/if}
						</b>
					</div>
				</div>
			{/if}
			{#if draw.done}
				<div class="fl-done" class:on={pic.is('done')} data-say="done" aria-hidden={!pic.is('done')}>
					<Money fig={draw.done} /> at completion
				</div>
			{/if}
		</div>
		<i class="fl-ground"></i>

		{#if bar}
			<!-- The loan, in the ground under the end it has paid for. -->
			<div class="fl-loan" class:deep={whole !== undefined && !beside}>
				<svg
					class="fl-drop"
					class:off={stop !== undefined}
					viewBox="0 0 100 10"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<path d="M{100 - owed * 100} 0L{100 - bar.drawn * 100} 10M100 0V10" />
				</svg>
				{#if bar.sanctioned > bar.drawn}
					<i
						class="fl-bar fl-rest"
						class:on={pic.is('drawn')}
						style:left={pc(1 - bar.sanctioned)}
						style:width="calc({pc(bar.sanctioned - bar.drawn)} - 2px)"
					></i>
				{/if}
				<i class="fl-bar fl-drawn" class:on={pic.is('drawn') || pic.is('loan')} style:width={pc(bar.drawn)}></i>
				{#if whole && sanctioned}
					<span class="fl-sum" class:beside>{sanctioned.label} <b><Money fig={whole} /></b></span>
					{#if sanctioned.sub && bar.sanctioned > bar.drawn}
						<span class="fl-lab" style:left={px(within((1 - bar.sanctioned) * width, 0, Math.max(width - 230, 0)))}>
							<Bits bits={sanctioned.sub} />
						</span>
					{/if}
				{:else}
					<span class="fl-lab near">The loan</span>
				{/if}
				<span class="fl-lab far"><b>{saidShare(sheet, 'drawn', draw.drawn ?? 0)}</b> drawn</span>
			</div>
		{:else if masked}
			<p class="fl-hid">What is owned and owed is hidden with the amounts</p>
		{/if}

		{#if draw.handover}
			<div class="fl-when" class:on={pic.is('handover')} data-part="handover">
				<div class="fl-months" aria-hidden="true">
					{#each boxes as b, i (i)}<i class:yr={b.year} style:--i={i}></i>{:else}<i class="unset"></i>{/each}
				</div>
				<KeyRound class="lc fl-key" aria-hidden="true" />
				<span class="fl-lab near">Today</span>
				{#if away}<span class="fl-lab mid">{away}</span>{/if}
				<span class="fl-lab far"><b>{draw.handover}</b></span>
				<Hit
					{pic}
					key="handover"
					label="Handover {draw.handover}{away ? `, ${away} away` : ''}"
					style="inset:-6px 0 0;z-index:5"
				/>
			</div>
		{/if}

		<!-- What may be pressed: each owner's floor by its name, what is owned, what is lent, and the loan under it. -->
		{#each draw.owners as o, i (i)}
			{@const spot = presses[i] ?? { from: 0, part: 1 }}
			<Hit
				{pic}
				key="owner:{i}"
				label="{o.name}’s {partWord(o.share)}, {spokenFig(o.fig, masked)}"
				style={split
					? over(signs.tagsLeft ? '0' : '65%', '35%', spot.from, spot.from + spot.part)
					: over('0', '100%', spot.from, spot.from + spot.part)}
			/>
		{/each}
		{#if split}
			<Hit
				{pic}
				key="own"
				label="Owned, {saidShare(sheet, 'own', draw.owned ?? 0)} of the value"
				style={signs.tagsLeft
					? over('35%', pc(own - 0.35), 0, 1)
					: over('0', `max(44px, ${pc(Math.min(own, 0.65))})`, 0, 1)}
			/>
			<Hit
				{pic}
				key="loan"
				label="The loan on it, {saidShare(sheet, 'loan', draw.owed ?? 0)} of the value"
				style={signs.tagsLeft
					? `right:0;width:max(44px, ${pc(1 - own)});top:var(--fl-top);height:var(--fl-h);z-index:5`
					: over(`max(44px, ${pc(own)})`, pc(Math.max(0.65 - own, 0)), 0, 1)}
			/>
		{/if}
		{#if bar}
			<Hit
				{pic}
				key="drawn"
				label="The loan: {saidShare(sheet, 'drawn', draw.drawn ?? 0)} of it is drawn"
				style="right:0;width:max(44px, {pc(
					bar.sanctioned
				)});top:calc(var(--fl-top) + var(--fl-h) + 6px);height:46px;z-index:5"
			/>
		{/if}
	</div>
</div>
