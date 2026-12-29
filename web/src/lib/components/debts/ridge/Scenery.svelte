<script lang="ts">
	// What stands round the range and for nothing on it (MA-496, 1d): a clear noon and the gold of the evening over it, stars,
	// two pale ranges, a bank of cloud, the sun that goes down at the shore or the moon it takes over from, one gull and the
	// sea. It is drawn once; `light` moves it on with the walk, by transform and opacity alone.
	import { clamp, mix } from '#lib/world/ring.ts';
	import { cloudsOf, hillsOf, OVER, ringsOf, seaOf, starsOf } from './air.ts';
	import type { Lay } from './lay.ts';

	let { lay, uid }: { lay: Lay; uid: string } = $props();

	const rings = $derived(ringsOf(lay));
	const hills = $derived(hillsOf(lay));
	const sea = $derived(seaOf(lay));
	const wide = $derived(lay.width + OVER * 2);

	let gold = $state<SVGElement>();
	let orb = $state<SVGElement>();
	let cloud = $state<SVGElement>();
	let gull = $state<SVGElement>();
	let road = $state<SVGElement>();
	const far = $state<(SVGElement | undefined)[]>([]);

	/** `day` is 0 today and 1 when the last loan ends. */
	export function light(day: number): void {
		const { sun, ground, tall, width, big } = lay;
		const slide = big ? 3 : 2;
		if (gold) gold.style.opacity = ((day * day * 40 + day * 60) / 100).toFixed(3);
		if (orb) {
			const y = ground - sun * mix(1.05, -0.34, day) - sun * 2;
			orb.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
			orb.style.setProperty('--noon', clamp(day / 0.8, 0, 1).toFixed(3));
			orb.style.setProperty('--rise', clamp((day - 0.34) / 0.32, 0, 1).toFixed(3));
		}
		if (cloud) cloud.style.transform = `translate3d(${(-day * 14 * slide).toFixed(1)}px,0,0)`;
		if (road) {
			road.style.transform = `scale(${(0.7 + 0.3 * day).toFixed(3)},1)`;
			road.style.opacity = (0.7 + 0.3 * day).toFixed(2);
		}
		hills.forEach((h, i) => {
			const node = far[i];
			if (node) node.style.transform = `translate3d(${(-day * h.slide * slide * (big ? 2 : 1.5)).toFixed(1)}px,0,0)`;
		});
		if (gull)
			gull.style.transform = `translate3d(${(width * mix(0.54, 0.63, day)).toFixed(1)}px,${(ground - tall * mix(1.14, 1.06, day)).toFixed(1)}px,0)`;
	}
</script>

{#snippet sky()}
	<rect width={lay.width} height={lay.ground + 2} class="rz-sk" style="--p:0%" />
	{#each rings as ring (ring.r)}
		<circle cx={lay.sunX} cy={lay.ground} r={ring.r + 3} class="rz-sk-shade" />
		<circle cx={lay.sunX} cy={lay.ground} r={ring.r} class="rz-sk{ring.two ? ' two' : ''}" style="--p:{ring.p}%" />
	{/each}
{/snippet}

<svg class="rz-l rz-noon" width={lay.width} height={lay.ground + 2} aria-hidden="true">
	{@render sky()}
	<path d={starsOf(lay)} class="rz-stars" />
</svg>
<svg class="rz-l rz-gold" width={lay.width} height={lay.ground + 2} aria-hidden="true" bind:this={gold}>
	{@render sky()}
</svg>
{#each hills as h, i (h.id)}
	<svg
		class="rz-l moves rz-far {h.id}"
		width={wide}
		height={lay.ground}
		style="left:{-OVER}px"
		aria-hidden="true"
		bind:this={far[i]}
	>
		<linearGradient id="{uid}-haze-{h.id}" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" class="rz-haze-0" />
			<stop offset="1" class="rz-haze-1" />
		</linearGradient>
		<path d={h.line} class="rz-far-fill" />
		<path d={h.faces} class="rz-far-lit" />
		<path d={h.line} class="rz-far-edge" />
		<rect y={lay.ground - h.haze} width={wide} height={h.haze} fill="url(#{uid}-haze-{h.id})" />
	</svg>
{/each}
<svg class="rz-l moves rz-cloud" width={lay.width + 80} height={lay.ground} aria-hidden="true" bind:this={cloud}>
	<path d={cloudsOf(lay)} />
</svg>
<!-- cut off at the sea's edge, so the sun goes into the water -->
<div class="rz-l rz-orbs" style="height:{lay.ground}px">
	<svg
		class="rz-orb"
		width={lay.sun * 4}
		height={lay.sun * 4}
		viewBox="-2 -2 4 4"
		style="left:{lay.sunX - lay.sun * 2}px"
		aria-hidden="true"
		bind:this={orb}
	>
		<circle r="1.66" class="rz-sun-haze" />
		<g class="rz-sun-gold">
			<circle r="1.28" class="rz-sun-rim" />
			<circle r="1" class="rz-sun" />
		</g>
		<g class="rz-sun-noon">
			<circle r="1.28" class="rz-sun-rim" />
			<circle r="1" class="rz-sun" />
		</g>
		<g class="rz-moon">
			<circle r="1" class="rz-moon-dark" />
			<path d="M0.28 -0.96A1 1 0 1 0 0.96 0.28A0.86 0.86 0 1 1 0.28 -0.96Z" class="rz-moon-lit" />
		</g>
	</svg>
</div>
<svg class="rz-l moves rz-gull" width="34" height="16" viewBox="0 0 34 16" aria-hidden="true" bind:this={gull}>
	<path d="M1 5C6 1 11 2 16.4 9C20 2.6 26 0.6 33 3.4C27 3.8 22.4 6.6 18.4 13.4L15.4 13.8C12 8.2 7 5.4 1 5Z" />
</svg>
<svg
	class="rz-l"
	width={lay.width - sea.from}
	height={sea.deep}
	viewBox="{sea.from} 0 {lay.width - sea.from} {sea.deep}"
	style="left:{sea.from}px;top:{lay.ground}px"
	aria-hidden="true"
>
	<rect x={sea.from} width={lay.width - sea.from} height={sea.deep} class="rz-w0" />
	{#each sea.waves as wave, i (i)}<path d={wave} class="rz-w rz-w{i + 1}" />{/each}
</svg>
<svg
	class="rz-l moves rz-road"
	width={lay.sun * 3}
	height={sea.deep}
	viewBox="{-lay.sun * 1.5} 0 {lay.sun * 3} {sea.deep}"
	style="left:{lay.sunX - lay.sun * 1.5}px;top:{lay.ground}px"
	aria-hidden="true"
	bind:this={road}
>
	<path d={sea.road} />
</svg>
