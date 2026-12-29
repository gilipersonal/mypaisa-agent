<script lang="ts">
	// The labels over the picture (MA-497, 3a): at most five real buttons, each beside what it names on a thin pole that ends
	// there. `plates.ts` works out where they stand. They step aside while the picture moves and come back when it is still,
	// and a slow drift is followed; the page hands on the world's `frame` after each drawn frame (`plates.frame()`). They
	// live in the picture's own box, so a finger that starts on one still turns the ring.
	import '#lib/styles/isles.css';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { onDestroy, tick, untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { hideAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Box, Spot } from '#lib/world/types.ts';
	import type { Plate } from './plate.ts';
	import { PlatesShow } from './plates-show.svelte.ts';
	import { MOST } from './plates.ts';

	let {
		items,
		at,
		room,
		keep,
		lead,
		off = [],
		solid,
		hide = false
	}: {
		items: readonly Plate[];
		at: (id: string) => Spot | null;
		/** What they may stand in, and what lies over the picture there already, in px of its box. */
		room: () => Box;
		keep?: () => Box[];
		/** The island in front, which they keep clear of as far as they can. */
		lead?: string | undefined;
		/** Other things no label may lie on. */
		off?: readonly string[];
		/** What hides the things behind it. */
		solid?: () => Box[];
		hide?: boolean;
	} = $props();
	const privacy = usePrivacy();

	const five = $derived(items.slice(0, MOST));
	let layer: HTMLElement | undefined = $state();

	const boxOf = (id: string): Box[] => {
		const box = at(id)?.box;
		return box ? [box] : [];
	};
	const drawn = () => [...(layer?.querySelectorAll<HTMLElement>('[data-plate]') ?? [])];
	const show = new PlatesShow({
		asks: () => {
			const nodes = drawn();
			return five.map((p) => {
				const node = nodes.find((n) => n.dataset.plate === p.id);
				return { id: p.id, w: node?.offsetWidth ?? 0, h: node?.offsetHeight ?? 0, like: p.like, up: p.up };
			});
		},
		at: (id) => at(id),
		room: () => ({
			room: room(),
			keep: keep?.() ?? [],
			lead: lead === undefined ? undefined : boxOf(lead)[0],
			solid: solid?.() ?? [],
			off: off.flatMap((id) => boxOf(id).map((box) => ({ id, box })))
		})
	});
	onDestroy(() => {
		show.stop();
	});

	/** After each drawn frame. */
	export function frame(): void {
		show.frame();
	}
	/** The room has changed: a sheet rose, or the page's width did. */
	export function place(): void {
		show.place();
	}

	// other labels, or other words on the same ones: they are measured and placed again, and the keyboard's place is kept
	const ids = $derived(five.map((p) => p.id).join(' '));
	const laid = $derived(
		[...five.map((p) => `${p.name} ${p.fig?.amount ?? ''} ${p.note ?? ''}`), privacy.on, hide].join('|')
	);
	let had = { ids: '', here: false };
	$effect.pre(() => {
		had = { ids, here: layer?.contains(document.activeElement) ?? false };
	});
	let were = '';
	$effect(() => {
		if (ids === were) return;
		were = ids;
		untrack(() => {
			show.anew();
			if (had.here && !layer?.contains(document.activeElement))
				void tick().then(() => {
					drawn()[0]?.focus({ preventScroll: true });
				});
		});
	});
	let said = '';
	$effect(() => {
		const now = laid;
		untrack(() => {
			if (said !== now) show.place();
			said = now;
		});
	});
	$effect(() => {
		// the app's own font lands after the first plates are measured
		void document.fonts.ready.then(place);
	});

	const heard = (p: Plate) => (p.say === undefined ? undefined : hideAmounts(p.say, privacy.on));
</script>

<div class="isl-plates" class:off={!show.there || hide} inert={hide} bind:this={layer}>
	{#each five as p (p.id)}
		{@const now = show.of(p.id)}
		{#if now?.pole}
			{@const { x1, y1, x2, y2 } = now.pole}
			<i
				class="isl-pole"
				style:transform="translate({(x1 + now.dx - 1).toFixed(1)}px, {(y1 + now.dy).toFixed(1)}px) rotate({(-Math.atan2(
					x2 - x1,
					y2 - y1
				)).toFixed(4)}rad) scaleY({(Math.hypot(x2 - x1, y2 - y1) / 100).toFixed(3)})"
				aria-hidden="true"
			></i>
		{/if}
		<button
			type="button"
			class="isl-plate isl-{p.tone}"
			class:small={p.small}
			class:on={p.on}
			class:gone={!now}
			style:transform={now ? `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px)` : undefined}
			aria-label={heard(p)}
			data-testid={TestIDs.islePlate}
			data-plate={p.id}
			onclick={p.go}
		>
			<span class="isl-n">
				{p.name}{#if p.leads}<ChevronRight class="lc" aria-hidden="true" />{/if}
			</span>
			{#if p.fig}<b><Amount fig={p.fig} /></b>{/if}
			{#if p.note}<span class="isl-s">{p.note}</span>{/if}
		</button>
	{/each}
</div>
