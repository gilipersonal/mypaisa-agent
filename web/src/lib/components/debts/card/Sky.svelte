<script lang="ts">
	// Behind everything (MA-496, 1d): the sky as rings of paper round a sun on the water, warmer the nearer, cooler while a
	// statement stands; by night a moon and stars; and at the left, far off in the mist, the foot of the range.
	import type { PartOf } from './parts.ts';
	import type { Place } from './place.ts';
	import { rings, stars } from './water.ts';

	let { at, part }: { at: Place; part: PartOf } = $props();

	const CLOUD =
		'M0 14a7 7 0 0 1 0-14h34a7 7 0 0 1 7-7h70a7 7 0 0 1 0 14h22a7 7 0 0 1 0 14h-30a7 7 0 0 1-7 7H40a7 7 0 0 1 0-14Z';
	const GULL = 'M0 0C6-10 15-13 21-5 27-14 38-14 46-5 37-9 28-6 22 3 16-4 8-5 0 0Z';
	/** Left, top, size. */
	const clouds = $derived(
		at.big
			? [
					[at.free * 0.27, 74, 1],
					[at.free * 0.68, 118, 0.8],
					[at.free * 0.05, 196, 0.62]
				]
			: [[at.free * 0.52, at.water - at.tall - 26, 0.62]]
	);
	const gull = $derived(at.big ? [at.free * 0.5, 58, 1] : [at.free * 0.8, Math.max(14, at.water - at.tall - 56), 0.8]);
	const move = ([x = 0, y = 0, k = 1]: readonly number[]) =>
		`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${String(k)})`;
	const ridge = $derived({ width: at.big ? at.x0 + 40 : at.free * 0.62, height: at.big ? 138 : 74 });
</script>

<div class="cd-sky">
	<svg width={at.width} height={at.height}>
		{#each rings(at) as r (r.r)}
			<circle class="cd-ring" class:warm={r.warm > 60} cx={at.sun.x} cy={at.sun.y} r={r.r} style:--p="{r.warm}%" />
		{/each}
		<g class="cd-stars">
			{#each stars(at) as s, i (i)}<circle cx={s.x} cy={s.y} r={s.r} />{/each}
		</g>
		{#each clouds as c, i (i)}<path class="cd-cloud" transform={move(c)} d={CLOUD} />{/each}
		<path class="cd-gull" transform={move(gull)} d={GULL} />
	</svg>
	<i class="cd-cool" {@attach part('cool')}></i>
	<svg width={at.width} height={at.height}>
		<circle class="cd-glow" cx={at.sun.x} cy={at.sun.y} r={at.sun.r * 1.32} />
		<circle class="cd-sun" cx={at.sun.x} cy={at.sun.y} r={at.sun.r} />
	</svg>
</div>
<div class="cd-far" style:top="{at.water - ridge.height}px" {@attach part('ridge')}>
	<svg width={ridge.width} height={ridge.height + 4} viewBox="0 0 400 140" preserveAspectRatio="none">
		<path class="r0" d="M-10 142V30L22 8 52 40 84 22 128 62 160 50 214 90 246 82 300 116 336 112 396 141Z" />
		<path
			class="s0"
			d="M22 8L52 40 44 46 34 34 26 46 14 30-10 46V30ZM84 22L108 44 98 50 88 40 78 48 66 32ZM160 50L180 65 170 68 160 62 148 66 142 56Z"
		/>
		<path
			class="r1"
			d="M22 8L52 40 60 76 40 142H-10V60ZM84 22L128 62 120 96 142 142H70L76 80ZM160 50L214 90 206 118 226 142H160L170 100Z"
		/>
		<path class="r2" d="M-10 142V96L40 84 92 112 136 100 196 124 240 118 330 141Z" />
		<path class="e0" d="M-10 30L22 8 52 40 84 22 128 62 160 50 214 90 246 82 300 116 336 112 396 141" />
	</svg>
</div>
