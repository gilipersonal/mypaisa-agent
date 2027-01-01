<script lang="ts">
	// The sky the island stands in (MA-501, MA-505), and the near ground before it. The place on the dial gives its hour (the
	// first day is a dawn, today is noon, the last day is an evening) and its season. It fills its parent; the scene is given
	// as `children` and stands between the two. Nothing in it is read out.
	import './through.css';
	import { untrack } from 'svelte';
	import { edgeOf } from './edge.ts';
	import { lightAt, skyPaint, starsIn, sunAt, treesOf } from './sky.ts';
	import type { Hour, Season, SkyProps } from './types.ts';

	let {
		hour,
		season,
		next,
		turned,
		along,
		ground,
		beside,
		lead = 0,
		words = [],
		horizon,
		children
	}: SkyProps = $props();

	const HOURS: readonly Hour[] = ['noon', 'dawn', 'gold'];
	const PEAKS = '0 128 84 78 170 132 268 54 392 138 486 96 590 146 716 112 838 156 948 122 1074 160 1200 116'.split(
		' '
	);
	/** Each second peak has a face in shade, down to the foot of the one after it. */
	const SHADES = Array.from({ length: 5 }, (_, i) => {
		const at = (k: number): number => Number(PEAKS[i * 4 + 2 + k]);
		const [x, y, u, v] = [at(0), at(1), at(2), at(3)];
		return `M${String(x)} ${String(y)}L${String(u)} ${String(v)}L${String(x + (u - x) * 0.22)} 240L${String(x - 8)} 190Z`;
	}).join('');

	let width = $state(0);
	let height = $state(0);
	const paint = skyPaint();
	const edge = $derived(edgeOf(width));
	const light = $derived(lightAt(hour));
	const tall = $derived(height - lead);
	const sun = $derived.by(() => {
		const { x, y } = sunAt(hour, width, tall, beside);
		return { x, y: y + lead };
	});
	const stars = $derived(starsIn(width, height, words));
	const share = (h: Hour): number => (h === 'noon' ? 1 : light[h]);
	const clouds = $derived([
		{ x: width * 0.04 - along * 90, y: lead + tall * 0.3, k: 1 },
		{ x: width * (beside ? 0.4 : 0.72) - along * 120, y: lead + tall * (beside ? 0.1 : 0.56), k: 0.7 }
	]);

	/** The season that is there, and the one that comes over it: by as much as it is told, or by itself. */
	let was = $state<Season>();
	let shown = untrack(() => season);
	$effect.pre(() => {
		if (season === shown) return;
		was = turned === undefined ? shown : undefined;
		shown = season;
	});
	const lands = $derived.by((): { season: Season; over: number | 'comes' }[] => {
		if (next && next !== season && turned)
			return [
				{ season, over: 1 },
				{ season: next, over: turned }
			];
		if (was && was !== season)
			return [
				{ season: was, over: 1 },
				{ season, over: 'comes' }
			];
		return [{ season, over: 1 }];
	});
</script>

{#snippet hills()}
	<svg class="thr-hills" viewBox="0 0 1200 240" preserveAspectRatio="none">
		<path class="h0" d="M{PEAKS.join(' ')}V240H0Z" />
		<path class="h1" d={SHADES} />
		<path class="h2" d="M0 190C150 150 260 176 400 196S700 214 860 184S1100 168 1200 188V240H0Z" />
	</svg>
{/snippet}

<div class="thr-sky" class:beside style={paint} bind:clientWidth={width} bind:clientHeight={height}>
	<div class="thr-back" aria-hidden="true">
		{#each HOURS as h (h)}<i class="thr-hour {h}" style:opacity={share(h).toFixed(3)}></i>{/each}
		<svg class="thr-stars" {width} {height}>
			{#each stars as star, i (i)}<circle cx={star.x} cy={star.y} r={star.r} opacity={star.o} />{/each}
		</svg>
		<div class="thr-sun" style:transform="translate3d({sun.x.toFixed(1)}px, {sun.y.toFixed(1)}px, 0)">
			<i class="glow"></i><i class="day"></i><i class="eve" style:opacity={light.low.toFixed(3)}></i>
		</div>
		{#each clouds as c, i (i)}
			<svg
				class="thr-cloud"
				viewBox="0 0 160 56"
				width="160"
				height="56"
				style:transform="translate3d({c.x.toFixed(1)}px, {c.y.toFixed(1)}px, 0) scale({c.k})"
			>
				<path
					class="a"
					d="M18 50a16 16 0 0 1 3-31a25 25 0 0 1 47-5a19 19 0 0 1 32 7a15 15 0 0 1 28 9a10 10 0 0 1 8 20Z"
				/>
				<path class="b" d="M18 50a16 16 0 0 1-13-11c18 6 34-4 50 1s40 2 56-2s24 2 33-3a10 10 0 0 1-8 15Z" />
			</svg>
		{/each}
		{#each HOURS as h (h)}
			{#if horizon}
				<div class="thr-land own {h}" style:opacity={share(h).toFixed(3)}>
					{@render horizon({ hour: h, width, height, ground, sag: edge.sag })}
				</div>
			{:else}
				<div class="thr-land {h}" style:opacity={share(h).toFixed(3)} style:bottom="{ground - edge.sag - 2}px">
					{@render hills()}
				</div>
			{/if}
		{/each}
		{#if beside && !horizon}
			{#each HOURS as h (h)}<i class="thr-quiet {h}" style:opacity={share(h).toFixed(3)}></i>{/each}
		{/if}
	</div>
	{@render children?.()}
	<div class="thr-globe" style:height="{ground}px" aria-hidden="true">
		{#each lands as land (land.season)}
			<div
				class="thr-season {land.season}"
				class:comes={land.over === 'comes'}
				style:opacity={land.over === 'comes' ? undefined : land.over.toFixed(3)}
				onanimationend={() => (was = undefined)}
			>
				<i
					class="soil"
					style:left="{width / 2 - edge.half}px"
					style:width="{edge.half * 2}px"
					style:height="{Math.max(edge.tall * 2, ground * 2)}px"
					style:border-radius="{edge.half}px / {edge.tall}px"
				></i>
				{#each treesOf(land.season, width) as tree, i (i)}
					<svg
						class="thr-tree"
						viewBox="-20 -50 44 60"
						width={tree.w}
						height={tree.h}
						style:left="{tree.x}px"
						style:top="{tree.y}px"
					>
						{#if tree.fir}
							<path class="k" d="M0 0h4v9h-4z" />
							<path class="l" d="M2-46L18 2H-14Z" />
							<path class="s" d="M2-46L18 2H4Z" />
						{:else}
							<path class="k" d="M0-8h4v17h-4z" />
							<path class="l" d="M2-48L17-38L20-20L10-5H-7L-16-20L-12-38Z" />
							<path class="s" d="M2-48L17-38L20-20L10-5H3L6-24Z" />
						{/if}
					</svg>
				{/each}
			</div>
		{/each}
	</div>
</div>
