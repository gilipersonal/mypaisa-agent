<script lang="ts">
	// A record with one figure (MA-489, 1a): its part of what it counts in, drawn out of the whole and laid under it, whose
	// it is, the months since the figure was taken, and the pieces that are not on record yet, each with a tab that fits a
	// notch in the block. With amounts hidden the whole is one bar: a share of a total that is hidden gives both away.
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { onDestroy, untrack } from 'svelte';
	import { Player, browserLeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
	import { shellIfAny } from '#lib/components/shell/actions.ts';
	import type { SliceDraw } from '#lib/wealth/picture.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import { factOf, partWord, shareWords, spokenFig, whenSeen, within } from './home-draw.ts';
	import Hit from './Hit.svelte';
	import { leavesOf } from './slice-leaves.ts';

	let { draw, sheet, pic, masked }: DrawProps<SliceDraw> = $props();
	const shell = shellIfAny();

	let width = $state(700);
	const share = $derived(within(draw.share));
	const others = $derived(draw.count - 1);
	/** It is drawn out of the whole only when there is something else in it. */
	const apart = $derived(!masked && others > 0 && share < 1);
	const pct = $derived(Math.round(share * 1e4) / 100);
	/** Its share as the figure beside the picture says it, so the two never differ. */
	const said = $derived(factOf(sheet, 'share')?.text ?? shareWords(share));
	const whole = $derived(draw.of.charAt(0).toUpperCase() + draw.of.slice(1));

	const leaves = $derived(
		draw.taken && sheet.picture
			? leavesOf(draw.taken, sheet.picture.today, Math.min(Math.floor((width + 4) / 35), 14))
			: []
	);
	const age = $derived(factOf(sheet, 'age'));
	/** What the day is called: a balance's or a value's. */
	const taken = $derived(age?.label ?? 'As of');

	/** What is missing, in the picture's own order; each asks for itself in the chat, where the member may write. */
	const pieces = $derived.by(() => {
		const asks = sheet.picture?.asks ?? [];
		const named = draw.pieces ?? [];
		return Array.from({ length: Math.max(asks.length, named.length) }, (_, i) => ({
			title: asks[i]?.title ?? named[i] ?? '',
			note: asks[i]?.note,
			ask: asks[i]?.ask
		}));
	});
	/** The words the block under the slice answers to: where its one figure is from, else whose it is. */
	const block = $derived(sheet.picture?.says?.some((s) => s.key === 'from') ? 'from' : 'whose');
	const blockOn = $derived(
		pic.is('from') || pic.is('whose') || (draw.owners.length < 2 && (pic.is('owner:0') || pic.is('each')))
	);
	const mine = $derived(pic.is('share') || pic.is('access') || pic.is('from'));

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
	const all = (node: HTMLElement, name: string) => [...node.querySelectorAll<HTMLElement>(name)];
	/** The leaves flip past, one after another, from the day it was taken to today. */
	function flip(node: HTMLElement, step: number, wait: number) {
		all(node, '.sl-leaf')
			.slice(1)
			.forEach((leaf, i) => {
				player.move(
					leaf,
					[{ transform: 'none' }, { transform: 'rotateX(-86deg)', offset: 0.35 }, { transform: 'none' }],
					380,
					{ delay: wait + i * step, fill: 'none' }
				);
			});
	}
	function play(node: HTMLElement) {
		player.stop();
		const wide = [{ transform: 'scaleX(0)' }, { transform: 'none' }];
		const drop = [
			{ transform: 'translateY(-14px)', opacity: 0 },
			{ transform: 'none', opacity: 1 }
		];
		all(node, '.sl-fill').forEach((fill, i) => {
			player.move(fill, wide, 380, { delay: i * 130 });
		});
		all(node, '.sl-word').forEach((word, i) => {
			player.move(word, [{ opacity: 0 }, { opacity: 1 }], 220, { delay: 220 + i * 130 });
		});
		player.move(node.querySelector<HTMLElement>('.sl-fan'), [{ opacity: 0 }, { opacity: 1 }], 260, { delay: 300 });
		all(node, '.sl-block').forEach((part, i) => {
			player.move(part, drop, 340, { delay: 320 + i * 80 });
		});
		all(node, '.sl-ask').forEach((part, i) => {
			player.move(part, drop, 360, { delay: 460 + i * 90 });
		});
		flip(node, 55, 320);
	}
	// its age, when it is lit, is told by the leaves flipping past again
	$effect(() => {
		if (!pic.is('age') || !box || player.env.reduced()) return;
		flip(box, 40, 0);
	});
</script>

<div class="sl-box">
	<div class="sl" data-draw={draw.kind} bind:clientWidth={width} bind:this={box}>
		<p class="sl-of">{whole}: <b><Money fig={draw.total} /></b></p>
		<div class="sl-all">
			{#if apart}
				<div
					class="sl-part sl-me"
					class:on={pic.is('share')}
					data-part="share"
					style:width="max(4px, calc({pct}% - 1px))"
					style:--y={mine ? '-3px' : '0px'}
				>
					<i class="sl-fill"></i>
					{#if share * width >= said.length * 7.5 + 6}<span class="sl-word">{said}</span>{/if}
				</div>
				<div
					class="sl-part sl-rest"
					class:on={pic.is('rest')}
					data-part="rest"
					style:width="calc({100 - pct}% - 1px)"
					style:--y={pic.is('rest') || pic.is('access') ? '-3px' : '0px'}
				>
					<i class="sl-fill"></i>
					{#if (1 - share) * width >= 180}
						<span class="sl-word">
							{#if draw.others}<Money fig={draw.others} />{/if} in {others}
							{others === 1 ? 'other' : 'others'}
						</span>
					{/if}
				</div>
				<Hit
					{pic}
					key="share"
					label="This record, {said} of {draw.of}"
					style="left:0;top:-3px;height:44px;width:max(44px, {pct}%);z-index:5"
				/>
				<Hit
					{pic}
					key="rest"
					label="The {others === 1 ? 'other' : `other ${String(others)}`}{draw.others
						? `, ${spokenFig(draw.others, masked)}`
						: ''}"
					style="right:0;top:-3px;height:44px;width:min(calc(100% - 44px), max(44px, {100 - pct}%));z-index:5"
				/>
			{:else if masked}
				<div class="sl-part sl-rest" data-part="rest" style:width="100%">
					<i class="sl-fill"></i><span class="sl-word">The share is hidden with the amounts</span>
				</div>
			{:else}
				<div class="sl-part sl-me" class:on={pic.is('share')} data-part="share" style:width="100%">
					<i class="sl-fill"></i><span class="sl-word">{said}: nothing else is in it</span>
				</div>
				<Hit {pic} key="share" label="This record, all of {draw.of}" style="inset:-3px 0;z-index:5" />
			{/if}
		</div>
		{#if apart}
			<svg class="sl-fan" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
				<polygon points="0,0 {pct},0 100,26 0,26" />
				<line x1={pct} y1="0" x2="100" y2="26" />
			</svg>
		{/if}

		{#if draw.owners.length > 1 && pieces.length === 0}
			<div class="sl-whose">
				{#each draw.owners as o, i (i)}
					{@const on = pic.is(`owner:${String(i)}`) || pic.is('each') || pic.is('whose')}
					<div
						class="sl-block sl-part"
						class:on
						data-part="owner:{i}"
						style:flex-grow={masked ? 1 : o.share}
						style:--x={!on ? '0px' : i === 0 ? '-4px' : i === draw.owners.length - 1 ? '4px' : '0px'}
					>
						<span>{o.name}’s {partWord(o.share)}</span><b><Money fig={o.fig} /></b>
						<Hit
							{pic}
							key="owner:{i}"
							label="{o.name}’s {partWord(o.share)}, {spokenFig(o.fig, masked)}"
							style="inset:0;z-index:5"
						/>
					</div>
				{/each}
			</div>
		{:else}
			<div class="sl-block sl-one sl-part" class:on={blockOn} data-part={block}>
				<b><Money fig={sheet.value} /></b>
				<span>{sheet.valueNote ?? (draw.owners[0] ? `all of it ${draw.owners[0].name}’s` : '')}</span>
				{#each pieces as p, i (p.title)}
					<i class="sl-notch" style:left="calc({(100 * i) / pieces.length}% + 22px)"></i>
				{/each}
				<Hit {pic} key={block} label="The figure, {spokenFig(sheet.value, masked)}" style="inset:0;z-index:5" />
			</div>
		{/if}

		{#if pieces.length > 0}
			<div class="sl-asks">
				{#each pieces as p, i (p.title)}
					{@const on = pic.is(`ask:${String(i)}`)}
					{@const ask = p.ask}
					<div class="sl-ask sl-part" class:on data-part="ask:{i}" style:--y={on ? 'var(--in)' : '0px'}>
						<i class="sl-tab"></i>
						<span class="sl-w">
							<b>{p.title}</b>{#if p.note}<span>{p.note}</span>{/if}
						</span>
						<Hit {pic} key="ask:{i}" label="{p.title}. {p.note ?? 'Not on record yet.'}" style="inset:0;z-index:5" />
						{#if ask !== undefined && shell}
							<button
								type="button"
								class="sl-say"
								aria-label="{p.title}, in the chat"
								title="Opens the chat"
								onclick={() => {
									shell.openChat(ask);
								}}
							>
								<MessageCircle class="lc lc-s" aria-hidden="true" />Say it
							</button>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		{#if leaves.length > 0}
			<div class="sl-age" data-part="age">
				<div class="sl-leaves" aria-hidden="true">
					{#each leaves as l, i (i)}
						{@const on = pic.is('age') && l.what === 'then'}
						<div class="sl-leaf {l.what} sl-part" class:on style:--y={on ? '-6px' : '0px'}>
							<span>{l.month}</span>{#if l.day}<b>{l.day}</b>{:else if l.what === 'folded'}<span>more</span>{:else}<i
								></i>{/if}
						</div>
					{/each}
				</div>
				{#if leaves.length > 1}
					<span class="fl-lab near"><b>{taken}</b></span>
					{#if age?.sub}<span class="fl-lab mid"><Bits bits={age.sub} /></span>{/if}
					<span class="fl-lab far"><b>Today</b></span>
				{:else}
					<span class="fl-lab near"><b>{taken} today</b></span>
				{/if}
				<Hit
					{pic}
					key="age"
					label="The figure is of {draw.takenLabel ?? 'an earlier day'}"
					style="inset:-6px 0 0;z-index:5"
				/>
			</div>
		{/if}
	</div>
</div>
