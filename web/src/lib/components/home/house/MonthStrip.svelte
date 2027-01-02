<script lang="ts">
	// The months (MA-504, h1), Home's one control (MA-477): what is still owed, falling to nothing, in the cloths of the
	// loans. Drag along it, press it or step it with the arrow keys, and the cloth on the house comes down. The pill goes on
	// to the next loan's end, and the flag to the last month. It hands the pointer to the line's own `Slide`, so a finger
	// scrolling past never moves the month; a mouse moves it only while its button is down.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeftRight from '@lucide/svelte/icons/chevrons-left-right';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { css } from '#lib/world/sky.ts';
	import { GOLD } from '#lib/world/house/hues.ts';
	import type { HouseData } from '#lib/world/house/types.ts';
	import { endsOf, namesOf, nextEnd } from '../isles/sky.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { LINE_ID, monthSaid } from '../month/panel.ts';
	import { SIDEWAYS_PX, Slide } from '../month/slide.ts';
	import { bandsOf, clears, owing } from './house.ts';

	let {
		choice,
		data,
		at,
		low,
		even,
		cloths,
		onhand,
		onjump
	}: {
		choice: HomeChoice;
		data: HouseData;
		/** Where the months have got to, between two of them on the way. */
		at: number;
		low: boolean;
		/** Amounts are hidden: one flat band, for a height would give one away. */
		even: boolean;
		cloths: ReadonlyMap<string, string>;
		/** A hand moved the month: it is there already. */
		onhand: () => void;
		/** A month pressed for; the last one is further off than the next. */
		onjump: (month: number, last?: boolean) => void;
	} = $props();
	const privacy = usePrivacy();

	const page = $derived(choice.page);
	const last = $derived(choice.last);
	const ends = $derived(endsOf(page.loans));
	const next = $derived(nextEnd(ends, choice.at));
	const here = $derived(choice.at > 0 ? ends.find((end) => end.at === choice.at) : undefined);
	const bands = $derived(even ? [] : bandsOf(data));
	const left = $derived(owing(page.loans, choice.at).length);
	const free = $derived(clears(page));
	const lastLabel = $derived(page.months.at(-1)?.label ?? '');
	const years = $derived(low ? [] : (page.line?.xs ?? []).filter((x) => x.at > 0.08 && x.at < 0.9));
	const t = $derived(last > 0 ? at / last : 0);

	/** More letters of names than this, and the pill says how many there are. */
	const most = $derived(low ? 24 : 46);
	const nextNames = $derived.by(() => {
		if (!next) return '';
		const names = namesOf(next.loans);
		return next.loans.length > 1 && names.length > most ? `${String(next.loans.length)} loans` : names;
	});
	const told = $derived.by(() => {
		if (left === 0) return low ? 'All paid off' : 'Everything is paid off';
		const loans = `${String(left)} ${left === 1 ? 'loan' : 'loans'}${choice.ahead ? ' left' : ''}`;
		return here && !low ? `${namesOf(here.loans)} paid off, ${loans}` : loans;
	});

	let down = $state(false);
	/** Where a press began. */
	let from = { x: 0, y: 0 };
	const slide = new Slide(
		() => choice,
		() => {
			onhand();
		}
	);
	$effect(() => () => {
		slide.stop();
	});

	/** In the sheet the browser takes no touch to scroll, so a finger that goes up or down first is let go here. */
	function passes(e: PointerEvent): boolean {
		if (e.pointerType === 'mouse' || choice.reading !== undefined) return false;
		const [across, along] = [Math.abs(e.clientX - from.x), Math.abs(e.clientY - from.y)];
		return along >= SIDEWAYS_PX && along > across;
	}

	let onward: HTMLElement | undefined = $state();
	let track: HTMLElement | undefined = $state();
	function back() {
		// the button goes with the month, so the keyboard's place goes to the one beside it
		(onward ?? track)?.focus({ preventScroll: true });
		onjump(0);
	}
	function on(to: number) {
		// with no loan left to end after that month the pill goes too
		if (!nextEnd(ends, to)) track?.focus({ preventScroll: true });
		onjump(to);
	}
</script>

<div class="hh-strip" style:--gold={css(GOLD)}>
	<div class="hh-now">
		{#if choice.kept}
			<button
				type="button"
				class="hh-back"
				aria-label="Back to today"
				data-testid={TestIDs.homeDockToday}
				onclick={back}
			>
				<RotateCcw class="lc" aria-hidden="true" />
			</button>
		{/if}
		<p class="hh-when" data-testid={TestIDs.homeMonth}><b>{choice.month.label}</b> <span>{told}</span></p>
		{#if next}
			<button
				type="button"
				class="hh-next"
				aria-label="On to {next.label}, when {namesOf(next.loans)} {next.loans.length > 1 ? 'are' : 'is'} paid off"
				data-testid={TestIDs.homeNextEnd}
				bind:this={onward}
				onclick={() => {
					on(next.at);
				}}
			>
				<span class="hh-tell">
					<span>{nextNames}</span> <b>{next.loans.length > 1 ? 'go' : 'goes'} {next.label}</b>
				</span>
				<ChevronRight class="lc" aria-hidden="true" />
			</button>
		{/if}
	</div>
	<div class="hh-line">
		<div class="hh-col">
			<div
				id={LINE_ID}
				class="hh-track"
				class:drags={down}
				role="slider"
				tabindex="0"
				aria-label="Slide along the months"
				aria-valuemin={0}
				aria-valuemax={last}
				aria-valuenow={choice.at}
				aria-valuetext={monthSaid(page, choice.month, privacy.on)}
				data-testid={TestIDs.homeLine}
				bind:this={track}
				onpointerdown={(e) => {
					down = e.isPrimary && e.button === 0;
					from = { x: e.clientX, y: e.clientY };
					slide.down(e);
				}}
				onpointermove={(e) => {
					if (!down) return;
					if (passes(e)) {
						down = false;
						slide.cancel(e);
					} else slide.move(e);
				}}
				onpointerup={(e) => {
					slide.up(e);
					down = false;
				}}
				onpointercancel={(e) => {
					slide.cancel(e);
					down = false;
				}}
				onkeydown={slide.key}
			>
				<span class="hh-bands" aria-hidden="true">
					<svg viewBox="0 0 {last} 100" preserveAspectRatio="none">
						{#each bands as band (band.id)}
							<path d={band.d} style:--w={cloths.get(band.id)} />
						{:else}
							<path class="flat" d="M0 62H{last}V100H0Z" />
						{/each}
					</svg>
					<i class="hh-past" style:transform="scaleX({t.toFixed(4)})"></i>
				</span>
				<span class="hh-nicks" aria-hidden="true">
					{#each ends as end (end.at)}<i style:left="{(100 * end.at) / last}%"></i>{/each}
				</span>
				<span class="hh-knob" style:transform="translateX({(t * 100).toFixed(3)}%)" aria-hidden="true">
					<i></i>
					<span><ChevronsLeftRight class="lc" /></span>
				</span>
			</div>
			<p class="hh-years" aria-hidden="true">
				<span>Today</span>
				{#each years as year (year.label)}<i style:left="{year.at * 100}%">{year.label}</i>{/each}
			</p>
		</div>
		<button
			type="button"
			class="hh-flag"
			class:not={!free}
			class:on={choice.at === last}
			aria-label="On to {lastLabel}{free ? ', when everything is paid off' : ''}"
			data-testid={TestIDs.homeLastMonth}
			onclick={() => {
				if (choice.at !== last) onjump(last, true);
			}}
		>
			<svg viewBox="0 0 64 54" aria-hidden="true">
				<path class="foot" d="M0 47H19" />
				<path class="cloth" d="M19 4C28 0 34 9 43 5S57 4 62 3V27C53 31 47 22 38 26S25 26 19 28Z" />
				<path class="pole" d="M19 52V2.5" />
			</svg>
			<span>{lastLabel}</span>
		</button>
	</div>
</div>
