<script lang="ts">
	// The picture of the home being paid for (MA-504, h1). It keeps one house while what it is built from stays the same,
	// and tells it the month, whose part, and how much room the page leaves it. Night and day are two houses. A screen
	// reader hears its one line; the boards, the strip and the cards say the rest.
	import { untrack } from 'svelte';
	import { browserCountEnv } from '#lib/components/loading/count.ts';
	import { isNight } from '#lib/pictures/night.svelte.ts';
	import { openHouse } from '#lib/world/house/open.ts';
	import type { House, HouseData, KindId, Spot, WorldPad } from '#lib/world/house/types.ts';

	let {
		data,
		even,
		month,
		part,
		pad,
		label,
		onpress,
		onmonth,
		onframe
	}: {
		data: HouseData;
		even: boolean;
		/** Where the months have got to, between two of them on the way. */
		month: number;
		part: Partial<Record<KindId, number>> | null;
		/** What the page's own things take; none until the page is measured, and nothing goes up before then. */
		pad: WorldPad | undefined;
		label: string;
		onpress: (what: string) => void;
		onmonth: (month: number) => void;
		/** After each drawn frame: the moment to place the boards. */
		onframe: () => void;
	} = $props();

	let host = $state<HTMLElement>();
	let house = $state.raw<House | null>(null);
	/** It goes up once; drawn again for the night, or from other figures, it is simply there. */
	let arrived = false;
	const key = $derived(JSON.stringify(data));
	const night = $derived(isNight());
	const measured = $derived(pad !== undefined);
	const PAD_MS = 420;
	let padded: WorldPad | undefined;

	/** Where a part of it stands, in px of the picture; nothing before it is drawn. */
	export function at(name: string): Spot | undefined {
		return house?.at(name);
	}
	export function nudge(name: KindId): void {
		house?.nudge(name);
	}

	$effect(() => {
		const node = host;
		const dark = night;
		if (!node || !key || !measured) return;
		const still = window.matchMedia('(prefers-reduced-motion: reduce)');
		const h = untrack(() => {
			const opened = openHouse({
				host: node,
				night: dark,
				// read each time something moves, so a change of the setting is followed
				get calm() {
					return still.matches;
				},
				even,
				data,
				...(pad ? { pad } : {})
			});
			opened.month(month, 0);
			opened.part(part, 0);
			padded = pad;
			house = opened;
			return opened;
		});
		// it may say that it stands there at once, and what hears it is nothing this waits on
		const stops = untrack(() => [
			h.on('frame', () => {
				onframe();
			}),
			h.on('ready', () => {
				onframe();
			}),
			h.on('month', (to) => {
				onmonth(to);
			}),
			h.on('press', (what) => {
				onpress(what);
			})
		]);
		if (!arrived) {
			arrived = true;
			const env = browserCountEnv();
			if (env.curtained())
				stops.push(
					env.onLift(() => {
						h.arrive();
					})
				);
			else h.arrive();
		}
		return () => {
			for (const stop of stops) stop();
			house = null;
			h.free();
		};
	});
	$effect(() => {
		house?.month(month, 0);
	});
	$effect(() => {
		house?.part(part);
	});
	$effect(() => {
		house?.hide(even);
	});
	$effect(() => {
		const to = pad;
		if (!to || !house) return;
		// a sheet pulled up moves the house; another width of page puts it where it belongs at once
		const moves = to.left === padded?.left && to.right === padded.right && to.top === padded.top;
		padded = to;
		house.pad(to, moves ? PAD_MS : 0);
	});
</script>

<div class="hh-world" role="img" aria-label={label} bind:this={host}></div>
