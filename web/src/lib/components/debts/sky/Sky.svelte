<script lang="ts">
	// The row of islands in the sky over the paper range (MA-496, 1d): each is the thing a loan bought, held by a chain to
	// the flag at the month the loan ends, and let go when the walk passes it. It lies over `Ridge` in one host and is placed
	// by the view Ridge gives. This file turns props into calls of the one sky it keeps (`sky.ts`); a hand's own doing comes
	// back in `front`, `onfront` and `onpress`, and a page that sets `front` or `at` hears nothing. The picture is hidden from
	// a screen reader; the plate is a real button, and the arrow keys on it bring the next one, as a swipe does.
	import '#lib/styles/debts-sky.css';
	import { untrack } from 'svelte';
	import { liveIsle } from '../isle/plastic.ts';
	import type { MonthNo, SkyProps } from '../parts.ts';
	import { toneOf } from './ink.ts';
	import { openSky, type OpenSky } from './sky.ts';

	const NONE = { top: 0, right: 0, bottom: 0, left: 0 };

	let {
		isles,
		front = $bindable(),
		near = null,
		at,
		view,
		hidden,
		pad = NONE,
		plate = false,
		onfront,
		onpress,
		now = at
	}: SkyProps & {
		/** Today, where the light is noon's; the first month it was given when left out. */
		now?: MonthNo;
	} = $props();

	let box: HTMLElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let reach: HTMLElement | undefined = $state();
	let probe: HTMLElement | undefined = $state();
	let label: HTMLElement | undefined = $state();
	let sky = $state.raw<OpenSky | null>(null);
	/** What a hand here last said, or the page last set: a `front` equal to it asks for nothing. */
	let told = '';

	const place = $derived(isles.findIndex((isle) => isle.id === front));
	const first = $derived(isles[place] ?? isles[0]);
	/** Only other islands are another row: new words on the same ones are not. */
	const key = $derived(
		JSON.stringify(
			isles.map(({ id, what, tone, nth, where, form, repaid, end }) => [id, what, tone, nth, where, form, repaid, end])
		)
	);

	const words = $derived(plate && first ? `${first.name} ${first.say}` : ' ');

	const darkNow = (node: HTMLElement): boolean => {
		const forced = node.closest('.t-dark, .t-light');
		return forced ? forced.classList.contains('t-dark') : window.matchMedia('(prefers-color-scheme: dark)').matches;
	};

	$effect(() => {
		const node = box;
		if (!node || !canvas || !reach || !probe || !key) return;
		const still = window.matchMedia('(prefers-reduced-motion: reduce)');
		const parts = { box: node, canvas, reach, probe };
		const it = untrack(() =>
			openSky({
				...parts,
				isles,
				front,
				now,
				at,
				pad,
				near: near !== null,
				night: darkNow(node),
				calm: () => still.matches,
				live: liveIsle,
				onfront(id) {
					told = front = id;
					onfront?.(id);
				},
				onpress: (id) => onpress?.(id)
			})
		);
		untrack(() => {
			told = front;
			sky = it;
			it.under(view);
			it.plate(label ?? null);
			it.fit(node.clientWidth, node.clientHeight);
		});

		const theme = (): void => {
			it.night(darkNow(node));
		};
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		scheme.addEventListener('change', theme);
		const classes = new MutationObserver(theme);
		classes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		const size = new ResizeObserver(() => {
			it.fit(node.clientWidth, node.clientHeight);
		});
		size.observe(node);
		const sight = new IntersectionObserver((seen) => {
			it.sight(seen.at(-1)?.isIntersecting ?? true);
		});
		sight.observe(node);
		return () => {
			scheme.removeEventListener('change', theme);
			classes.disconnect();
			size.disconnect();
			sight.disconnect();
			it.free();
		};
	});

	$effect(() => {
		sky?.under(view);
	});
	$effect(() => {
		sky?.walk(at);
	});
	$effect(() => {
		const to = front;
		if (to === told) return;
		told = to;
		sky?.go(to);
	});
	$effect(() => {
		sky?.near(near !== null);
	});
	$effect(() => {
		sky?.pad(pad);
	});
	// the range is drawn level when amounts are hidden: what the islands hang over is another ridge
	let level: boolean | undefined;
	$effect(() => {
		const to = hidden;
		if (level !== undefined && level !== to) sky?.anew();
		level = to;
	});
	$effect(() => {
		// other words on the plate are measured again
		if (words) sky?.plate(label ?? null);
	});
</script>

<div class="debt-sky" bind:this={box}>
	<canvas aria-hidden="true" bind:this={canvas}></canvas>
	<div class="debt-sky-reach" aria-hidden="true" bind:this={reach}></div>
	<i hidden bind:this={probe}></i>
	{#if plate && first}
		<button
			type="button"
			class="debt-sky-plate"
			style:--tone={toneOf(first.tone)}
			aria-label="{first.name}, {first.say}. {Math.max(0, place) + 1} of {isles.length}"
			bind:this={label}
			onclick={() => onpress?.(first.id)}
		>
			<b>{first.name}</b>
			<span>{first.say}</span>
		</button>
	{/if}
</div>
