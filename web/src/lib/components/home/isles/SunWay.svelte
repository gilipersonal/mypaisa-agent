<script lang="ts">
	// The sun on its way over the islands (MA-497, 3a), Home's one control (MA-477): drag it across the sky, press the way or
	// step it with the arrow keys, and the months go by. A mark crosses it in each month a loan goes. Under it one capsule
	// says the month and what goes next; a press goes on to that month, and another comes back to today. It hands the
	// pointer to the line's own `Slide`, so a finger scrolling past never moves the month; a mouse moves it only while its
	// button is down, for the picture under it would follow every pass.
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeftRight from '@lucide/svelte/icons/chevrons-left-right';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { LINE_ID, monthSaid } from '../month/panel.ts';
	import { Slide, type Hand, type Press } from '../month/slide.ts';
	import { endsOf, tellOf, wayOf, yearsOf } from './sky.ts';

	let {
		choice,
		at,
		width,
		wide,
		onhand,
		onjump
	}: {
		choice: HomeChoice;
		/** Where the sun is, between two months while it glides. */
		at: number;
		/** The picture's, in px. */
		width: number;
		wide: boolean;
		/** What moved the month: a hand has it there already. */
		onhand: (hand: Hand) => void;
		/** A month pressed for, not slid to. */
		onjump: (month: number) => void;
	} = $props();
	const privacy = usePrivacy();

	const last = $derived(choice.last);
	const way = $derived(wayOf(width, wide));
	const t = $derived(last > 0 ? at / last : 0);
	const sun = $derived(way.at(t));
	const ends = $derived(endsOf(choice.page.loans));
	const tell = $derived(tellOf(choice.page, ends, choice.at));
	const when = $derived(choice.month.label);
	const lastLabel = $derived(choice.page.months[last]?.label ?? '');

	/** The sun is taken where it is held: pressed near it, it never jumps to the pointer. */
	const NEAR = 34;
	let off = 0;
	let down = $state(false);
	const slide = new Slide(
		() => choice,
		(hand) => {
			onhand(hand);
		}
	);
	$effect(() => () => {
		slide.stop();
	});
	const press = (e: PointerEvent): Press => ({
		pointerType: e.pointerType,
		pointerId: e.pointerId,
		isPrimary: e.isPrimary,
		button: e.button,
		clientX: e.clientX - off,
		clientY: e.clientY,
		currentTarget: e.currentTarget
	});
	function take(e: PointerEvent & { currentTarget: HTMLElement }) {
		const box = e.currentTarget.getBoundingClientRect();
		const x = e.clientX - (box.left - way.x0);
		off = Math.hypot(x - sun.x, e.clientY - box.top - sun.y) < NEAR ? x - sun.x : 0;
		down = e.isPrimary && e.button === 0;
		slide.down(press(e));
	}

	/** How wide the capsule is: the last month's name steps aside for a long one. */
	let cap = $state(0);
	let onward: HTMLElement | undefined = $state();
	function back() {
		// the button goes with the month, so the keyboard's place goes to the one beside it
		onward?.focus({ preventScroll: true });
		onjump(0);
	}
	const RAYS = Array.from({ length: 12 }, (_ray, i) => i * 30);
</script>

<div class="hi-arc" style:width="{width}px" data-testid={TestIDs.homeSun}>
	<!-- its own box is the way's, from the first month to the last, so that a place across it is a month -->
	<div
		id={LINE_ID}
		class="hi-track"
		class:drags={down}
		style:left="{way.x0}px"
		style:width="{way.x1 - way.x0}px"
		role="slider"
		tabindex="0"
		aria-label="Slide along the months"
		aria-valuemin={0}
		aria-valuemax={last}
		aria-valuenow={choice.at}
		aria-valuetext={monthSaid(choice.page, choice.month, privacy.on)}
		onpointerdown={take}
		onpointermove={(e) => {
			if (down) slide.move(press(e));
		}}
		onpointerup={(e) => {
			slide.up(press(e));
			down = false;
		}}
		onpointercancel={(e) => {
			slide.cancel(press(e));
			down = false;
		}}
		onkeydown={slide.key}
	>
		<svg {width} height={way.height} style:left="{-way.x0}px" aria-hidden="true">
			<path class="hi-grab" d={way.d} />
			<path class="hi-way" d={way.d} pathLength="1" />
			<path class="hi-gone" d={way.d} pathLength="1" style:stroke-dasharray="{t} 2" />
			{#each ends as end (end.at)}<path class="hi-nick" d={way.nick(end.at / last)} />{/each}
		</svg>
		{#if wide}
			{#each yearsOf(choice.page, way) as year (year.label)}
				<span
					class="hi-year"
					class:off={Math.abs(year.x - sun.x) < 46}
					style:left="{year.x - way.x0}px"
					style:top="{year.y + 9}px"
				>
					{year.label}
				</span>
			{/each}
		{/if}
		<span class="hi-knob" style:transform="translate({(sun.x - way.x0).toFixed(1)}px, {sun.y.toFixed(1)}px)">
			<span class="hi-orb">
				<svg viewBox="-28 -28 56 56" aria-hidden="true">
					{#each RAYS as turn (turn)}<path transform="rotate({turn})" d="M-3.6 -20.5 0 -27 3.6 -20.5z" />{/each}
				</svg>
				<i><ChevronsLeftRight class="lc" aria-hidden="true" /></i>
			</span>
		</span>
	</div>

	<div class="hi-cap" bind:offsetWidth={cap}>
		{#if choice.kept}
			<button
				type="button"
				class="hi-back"
				aria-label="Back to today"
				data-testid={TestIDs.homeDockToday}
				onclick={back}
			>
				<RotateCcw class="lc" aria-hidden="true" />
			</button>
		{/if}
		<button
			type="button"
			class="hi-next"
			class:end={!tell.next}
			aria-disabled={!tell.next}
			aria-label={tell.next ? `${when}. ${tell.full}. On to ${tell.next.label}` : `${when}. ${tell.full}`}
			data-testid={TestIDs.homeNextEnd}
			bind:this={onward}
			onclick={() => {
				if (tell.next) onjump(tell.next.at);
			}}
		>
			<span><b>{when}</b><span>{tell.words}</span></span>
			{#if tell.next}<ChevronRight class="lc" aria-hidden="true" />{/if}
		</button>
	</div>
	<span class="hi-last" class:off={t > 0.8 || cap > width - 156} aria-hidden="true">{lastLabel}</span>
</div>
