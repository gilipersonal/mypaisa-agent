<script lang="ts">
	// The boards beside the home being paid for (MA-504, h1), each on a rod: what is ours at the finished front, what is
	// owed at the top of the cloth, which comes down with it, and the largest loans left at their own. They are placed after
	// each drawn frame, by transform alone. Ours opens Assets, what is owed every loan, and a loan's board that loan.
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import type { HomeLoan } from '#lib/wealth/home.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { Box, Spot } from '#lib/world/types.ts';
	import { shortNames, type End } from '../isles/sky.ts';
	import { leftAt } from '../month/cards.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { lengthOf, oursSaid } from '../month/panel.ts';
	import { rolled } from '../month/rolled.svelte.ts';
	import { oursBoard, owedAt, rightBoards, signAt, tillOf, type Ground, type Placed, type Right } from './boards.ts';
	import { doorway } from './door.ts';
	import { clears, largestLeft, owing } from './house.ts';
	import Short from './Short.svelte';

	let {
		choice,
		at,
		low,
		room,
		floor,
		over,
		cloths,
		still,
		even,
		away,
		paid,
		onowed,
		onloan
	}: {
		choice: HomeChoice;
		/** Where a part of the house stands. */
		at: (name: string) => Spot | undefined;
		/** On a phone: smaller, one loan's board, and none over the total. */
		low: boolean;
		/** How far right they may reach, and how far down, in px of the picture. */
		room: number;
		floor: number;
		/** The total on a phone, which they keep clear of. */
		over: Box | undefined;
		cloths: ReadonlyMap<string, string>;
		/** A hand moves the month, so the figures are simply the new ones. */
		still: boolean;
		/** Amounts are hidden, so no loan is larger than another. */
		even: boolean;
		/** One member's or country's part is shown, and a loan is nobody's part. */
		away: boolean;
		/** What has just been paid off. */
		paid: { end: End; key: number } | undefined;
		onowed: () => void;
		onloan: (id: string) => void;
	} = $props();
	const privacy = usePrivacy();

	const page = $derived(choice.page);
	const month = $derived(choice.month);
	const figures = rolled(
		() => ({ currency: month.net.currency, figures: [month.net.amount, month.owed.amount] }),
		() => still || privacy.on
	);
	const owes = $derived(owing(page.loans, choice.at).length > 0);
	const owns = $derived(page.picks.length > 0);
	/** All of it goes: said in words, for a fall as large as the figure over it says nothing more. */
	const gone = $derived(choice.at === 0 && clears(page) ? page.months.at(-1)?.label : undefined);
	const plates = $derived(away ? [] : largestLeft(page, choice.at, low ? 1 : 2, even));
	const ours = $derived(oursSaid(page));
	const Ours = $derived(ours.charAt(0).toUpperCase() + ours.slice(1));
	/** "Owed 136%" is as much as a narrow board has on one line: with more than that the rest goes on a second. */
	const SHORT = 9;
	const long = (name: string, part = ''): boolean => `${name} ${part}`.length > SHORT;
	const bare = ({ words: _words, ...change }: Change): Change => change;
	const said = (fig: Fig) => (privacy.on ? 'hidden' : maskedMoney(fig.amount, fig.currency, false, { whole: true }));
	const leftOf = (loan: HomeLoan): Fig | undefined => leftAt(loan, choice.at)?.fig;
	const size = (fig: Fig) => Math.min(9, lengthOf(fig, privacy.on));

	let host: HTMLElement | undefined = $state();
	let tight = $state(false);
	/** A short house on a phone has no room beside it for the changes, and a shorter one none for a loan's board. */
	const TIGHT = 214;
	const PLATED = 176;
	/** How far the board of what is owed is pushed up before the smaller loan's steps aside. */
	const PUSH = 26;

	const part = (id: string) => host?.querySelector<HTMLElement>(`[data-board="${CSS.escape(id)}"]`) ?? undefined;
	const sizeOf = (node: HTMLElement) => ({ w: node.offsetWidth, h: node.offsetHeight });

	/** Where each one that shows stands. */
	const stands: Record<string, Box | undefined> = {};
	function put(id: string, placed: Placed | undefined): void {
		const [board, rod] = [part(id), part(`${id}-rod`)];
		stands[id] = undefined;
		for (const node of [board, rod]) node?.classList.toggle('off', placed === undefined);
		if (!placed || !board || !rod) return;
		const { from, to, y } = placed.rod;
		const { w, h } = sizeOf(board);
		stands[id] = { l: placed.x, t: placed.y, r: placed.x + w, b: placed.y + h };
		board.style.transform = `translate(${placed.x.toFixed(1)}px, ${placed.y.toFixed(1)}px)`;
		rod.style.transform = `translate(${from.toFixed(1)}px, ${y.toFixed(1)}px) scaleX(${(Math.max(0, to - from) / 100).toFixed(4)})`;
	}

	/** What stands at the right, each at its part of the cloth. */
	function rightOnes(whole: Box): Right[] {
		const owed = part('owed');
		const high = whole.b - whole.t;
		const ones: Right[] = owed ? [{ id: 'owed', ...sizeOf(owed), box: owedAt(whole, at('owed')), leads: true }] : [];
		for (const { id } of low && high < PLATED ? [] : plates) {
			const [node, spot] = [part(id), at(id)];
			if (node && spot?.seen) ones.push({ id, ...sizeOf(node), box: spot.box, leads: false });
		}
		return ones;
	}

	/** Puts each one where its part of the house is now. */
	export function place(): void {
		if (!host) return;
		const [front, finished, cloth] = [at('owned'), at('ours'), at('owed')];
		const whole = [front, cloth].find((spot) => spot?.seen)?.box;
		if (!whole) return;
		const high = whole.b - whole.t;
		tight = low && high < TIGHT;
		const ground: Ground = { room, foot: low ? Math.min(whole.b, floor) : whole.b, edge: low ? 8 : 12 };
		const node = part('ours');
		if (node) {
			// with more owed than owned none of the front is finished, and the board stands at the house itself
			const own = finished?.seen ? finished.box : whole;
			put('ours', oursBoard(own, sizeOf(node), ground, low ? 8 : 18, tight ? 18 : 22, over));
		}
		const placed = rightBoards(rightOnes(whole), ground, {
			under: over,
			push: low ? Infinity : PUSH,
			reach: Math.max(40, high * 0.2)
		});
		for (const id of ['owed', ...plates.map((loan) => loan.id)]) put(id, placed.get(id));
	}
	$effect(() => {
		// another width, another month or another size of them: placed again with no frame to wait for
		const now = [room, floor, over, choice.at, plates, tight, privacy.on];
		if (now.length > 0) untrack(place);
	});

	/** The sign of a loan paid off falls from the cloth to the ground, rests and goes. */
	let sign = $state.raw<typeof paid>();
	$effect(() => {
		sign = paid;
	});
	function fall(node: HTMLElement): (() => void) | undefined {
		const front = at('owned');
		if (!front?.seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			node.hidden = true;
			return undefined;
		}
		const { t, b } = front.box;
		const sides = { ours: stands.ours, owed: part('owed') && stands.owed };
		const rest = signAt(front.box, Math.min(b - 8, floor), room, sides, (most) => {
			node.style.maxWidth = `${String(Math.floor(most))}px`;
			return sizeOf(node);
		});
		if (!rest) {
			node.hidden = true;
			return undefined;
		}
		const { x, y } = rest;
		const cloth = at('owed');
		const up = Math.min(y - 40, cloth?.seen ? cloth.box.t : t);
		const to = (down: number, turn: number) =>
			`translate(${x.toFixed(1)}px, ${down.toFixed(1)}px) rotate(${String(turn)}deg)`;
		const falls = node.animate(
			[
				{ opacity: 0, transform: to(up, -3) },
				{ opacity: 1, transform: to(up, -3), offset: 0.06, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
				{ opacity: 1, transform: to(y, 0), offset: 0.3, easing: 'ease-out' },
				{ opacity: 1, transform: to(y - 7, 1), offset: 0.36, easing: 'ease-in' },
				{ opacity: 1, transform: to(y, 0), offset: 0.42 },
				{ opacity: 1, transform: to(y, 0), offset: 0.88 },
				{ opacity: 0, transform: to(y, 0) }
			],
			{ duration: 1350, fill: 'both' }
		);
		falls.onfinish = () => {
			sign = undefined;
		};
		return () => {
			falls.cancel();
		};
	}
</script>

{#snippet change(of: Change | undefined)}
	{#if of}
		<div class="hh-ch">
			<Lit change={bare(of)} lead={lengthOf(of.fig, privacy.on) > 9 ? 'pct' : 'fig'} {still} />
			<span>{tillOf(of.words)}</span>
		</div>
	{/if}
{/snippet}

<div class="hh-boards" class:away class:tight inert={away} bind:this={host}>
	{#if owns}
		<i class="hh-rod" data-board="ours-rod"></i>
		<div class="hh-board hh-ours" data-board="ours">
			<a
				class="hh-way"
				href={resolve('/assets')}
				aria-label="{Ours}, {said(month.net)}{month.oursPct ? `, ${month.oursPct}` : ''}. Open Assets"
				data-testid={TestIDs.homeOursHalf}
				use:doorway={{ tone: 'c1' }}
			>
				<span class="hh-lb" class:long={long(Ours, month.oursPct)}>{Ours} <b>{month.oursPct ?? ''}</b></span>
				<b class="hh-fg" style:--n={size(month.net)}>
					<Short fig={{ ...month.net, amount: figures.figures[0] ?? month.net.amount }} />
				</b>
			</a>
			{@render change(month.netChange)}
		</div>
	{/if}
	{#if owes}
		<i class="hh-rod" data-board="owed-rod"></i>
		<div class="hh-board hh-owed" data-board="owed">
			<button
				type="button"
				aria-label="{page.owedLabel}, {said(month.owed)}{month.owedPct ? `, ${month.owedPct}` : ''}. Every loan"
				aria-haspopup="dialog"
				data-testid={TestIDs.homeOwedHalf}
				onclick={onowed}
			>
				<span class="hh-lb" class:long={long(page.owedLabel, month.owedPct)}>
					{page.owedLabel} <b>{month.owedPct ?? ''}</b>
				</span>
				<b class="hh-fg" style:--n={size(month.owed)}>
					<Short fig={{ ...month.owed, amount: figures.figures[1] ?? month.owed.amount }} />
				</b>
				{#if gone}<span class="hh-till">paid off by {gone.replaceAll(' ', '\u00a0')}</span>{/if}
			</button>
			{#if !gone}{@render change(month.owedChange)}{/if}
		</div>
	{/if}
	{#each plates as loan (loan.id)}
		{@const left = leftOf(loan)}
		<i class="hh-rod" data-board="{loan.id}-rod"></i>
		<button
			type="button"
			class="hh-plate"
			data-board={loan.id}
			data-testid={TestIDs.homeLoanBoard}
			style:--w={cloths.get(loan.id)}
			aria-label="{loan.name}, {left ? said(left) : ''} owed, {loan.ends}"
			aria-haspopup="dialog"
			onclick={() => {
				onloan(loan.id);
			}}
		>
			<span>{loan.short}</span>
			{#if left}<b style:--n={size(left)}><Short fig={left} /></b>{/if}
		</button>
	{/each}
	{#if sign}
		{#key sign.key}
			<div class="hh-paid" aria-hidden="true" {@attach fall}>
				<Check class="lc" aria-hidden="true" />{shortNames(sign.end.loans, low)} paid off
			</div>
		{/key}
	{/if}
</div>
