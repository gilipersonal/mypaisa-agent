<script lang="ts">
	// The picture of the turning islands (MA-497, 3a), which Home and Assets share. It turns the api's `isles` into the
	// world's options and keeps one world for its life: what a page changes moves the world, and what a hand does in the
	// world comes back in `front`, `level` and `thing`. It follows the theme (forced or the system's, and changed by hand),
	// Reduce Motion and its own size. The picture itself is hidden from a screen reader; what lies over it (`children`:
	// plates, slider, picker) says everything, and lives in the same box, so that a finger that starts on a plate still
	// turns the ring. An element in there that must keep its own drags is a slider, a field, or wears `data-still`.
	import { untrack, type Snippet } from 'svelte';
	import type { Isles } from '#lib/wealth/isles.ts';
	import type { KindId } from '#lib/wealth/records.ts';
	import { openWorld } from '#lib/world/open.ts';
	import type { Level, MonthPose, Pick, Spot, World, WorldPad } from '#lib/world/types.ts';
	import { padMs, partsOf, steer, worldOf } from './islands.ts';

	/** What the page's own marks over the picture are placed by. */
	interface View {
		/** Where a kind, a record or a loan stands, in px of the picture; null before anything is drawn. */
		at: (id: string) => Spot | null;
		/** Where the sun stands at `t`, 0 today to 1 the last month, in px of the picture. */
		arc: (t: number) => { x: number; y: number };
		/** True while it is drawn in 3D. */
		real: boolean;
	}

	interface Props {
		isles: Isles;
		/** The month looked at: the sun, what is left of each stone, how high an island rides. */
		month?: MonthPose | undefined;
		front?: KindId | undefined;
		level?: Level;
		thing?: string | null;
		/** A member's or a country's id ("akash", "GB"): each island shrinks to their part of it. */
		part?: string | null | undefined;
		/** Which things stay lit; the rest go pale. */
		light?: ((record: string, kind: KindId) => boolean) | null | undefined;
		/** Amounts are hidden: everything the same size. A viewer's own copy (`isles.even`) is drawn so whatever this says. */
		hidden: boolean;
		/** False: no sun or moon. A function: where the page's own stands. Left out, the world draws it. */
		sun?: false | ((t: number) => { x: number; y: number }) | undefined;
		/** False: it is simply there, with no arrival. */
		arrive?: boolean;
		/** What the page's cards and sheets cover, in px; the picture composes itself in the rest. */
		pad?: Partial<WorldPad>;
		label: string;
		onpick?: ((pick: Pick) => void) | undefined;
		/** After each drawn frame: the moment to place marks. */
		onframe?: (() => void) | undefined;
		/** It has come to rest. */
		onsettle?: (() => void) | undefined;
		children?: Snippet<[View]>;
	}

	let {
		isles,
		month,
		front = $bindable(),
		level = $bindable(0),
		thing = $bindable(null),
		part = null,
		light = null,
		hidden,
		sun,
		arrive = true,
		pad = {},
		label,
		onpick,
		onframe,
		onsettle,
		children
	}: Props = $props();

	const origin = { x: 0, y: 0 };
	let host = $state<HTMLElement>();
	let world = $state.raw<World | null>(null);
	let real = $state(false);
	/** What the world last said, or was last told: a prop equal to it asks for nothing. */
	let told: { front: KindId | undefined; level: Level; thing: string | null } = {
		front: undefined,
		level: 0,
		thing: null
	};
	let padded: Partial<WorldPad> = {};

	const even = $derived(hidden || isles.even === true);
	const given = $derived(worldOf(isles));
	/** The page's own way for the sun, asked each time, so that a page may lay it out again. */
	const way = $derived(typeof sun === 'function' ? (t: number) => (typeof sun === 'function' ? sun(t) : origin) : sun);
	/** Only another set of islands is another world; a new document with the same ones is not. */
	const key = $derived(JSON.stringify(given));

	const view: View = {
		at: (id) => world?.at(id) ?? null,
		arc: (t) => world?.arc(t) ?? origin,
		get real() {
			return real;
		}
	};

	/** The records of an island as a swipe meets them, from left to right; none before anything is drawn. */
	export function order(kind: KindId): readonly string[] {
		return world?.order(kind) ?? [];
	}

	/** Where a record's thing is on the screen now: a square with its feet on the thing's own; null while it is not drawn. */
	export function place(id: string): { x: number; y: number; w: number } | null {
		const box = world?.at(id)?.box;
		const at = host?.getBoundingClientRect();
		if (!box || !at) return null;
		const w = Math.max(box.r - box.l, box.b - box.t);
		return { x: at.left + (box.l + box.r - w) / 2, y: at.top + box.b - w, w };
	}

	function darkNow(node: HTMLElement): boolean {
		const forced = node.closest('.t-dark, .t-light');
		return forced ? forced.classList.contains('t-dark') : window.matchMedia('(prefers-color-scheme: dark)').matches;
	}

	/** The world has moved by a hand, or by what it was told. */
	function follow(w: World): void {
		told = { front: w.front ?? undefined, level: w.level, thing: w.thing };
		front = told.front;
		level = told.level;
		thing = told.thing;
	}

	$effect(() => {
		const node = host;
		if (!node || !key) return;
		const still = window.matchMedia('(prefers-reduced-motion: reduce)');
		const w = untrack(() =>
			openWorld({
				host: node,
				...given,
				night: darkNow(node),
				// read each time something moves, so a change of the setting is followed
				get calm() {
					return still.matches;
				},
				hidden: even,
				...(way === undefined ? {} : { sun: way }),
				arrive: arrive && !world,
				pad,
				...(front ? { front } : {}),
				level,
				...(thing ? { thing } : {})
			})
		);
		w.on('front', () => {
			follow(w);
		});
		w.on('level', () => {
			follow(w);
		});
		w.on('thing', () => {
			follow(w);
		});
		w.on('pick', (pick) => onpick?.(pick));
		w.on('frame', () => onframe?.());
		w.on('settle', () => onsettle?.());
		w.on('ready', () => {
			real = w.real;
		});
		untrack(() => {
			padded = pad;
			follow(w);
			world = w;
		});

		const theme = (): void => {
			w.night(darkNow(node));
		};
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		scheme.addEventListener('change', theme);
		const classes = new MutationObserver(theme);
		classes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		const size = new ResizeObserver(() => {
			w.fit();
		});
		size.observe(node);
		return () => {
			scheme.removeEventListener('change', theme);
			classes.disconnect();
			size.disconnect();
			w.free();
		};
	});

	$effect(() => {
		const to = { front, level, thing };
		const w = world;
		if (w)
			untrack(() => {
				if (steer(w, told, to, given.isles)) follow(w);
			});
	});
	$effect(() => {
		if (month) world?.month(month);
	});
	$effect(() => {
		world?.part(partsOf(isles, part));
	});
	$effect(() => {
		world?.light(light ?? null);
	});
	$effect(() => {
		world?.hide(even);
	});
	$effect(() => {
		const to = pad;
		world?.pad(
			to,
			untrack(() => padMs(padded, to))
		);
		padded = to;
	});
</script>

<!-- the group holds the keyboard's place while the plates step aside; arrows and Esc are the world's own -->
<div class="isles-picture" role="group" aria-label={label} tabindex="-1" bind:this={host}>
	{@render children?.(view)}
</div>

<style>
	.isles-picture {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		outline: none;
		/* sideways is the ring's; up and down stays the page's */
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		cursor: grab;
	}
	/* the mouse is over something a press goes to */
	.isles-picture:global(.is-over) {
		cursor: pointer;
	}
	.isles-picture:global(.is-held) {
		cursor: grabbing;
	}
</style>
