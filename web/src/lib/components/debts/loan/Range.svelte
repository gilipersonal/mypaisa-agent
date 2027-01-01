<script lang="ts">
	// The range on the horizon of a debt's page (MA-505, d2), once for each hour's colours: what is left at each month as a
	// mountain of folded paper, and a post at the month in hand. `range.ts` works out its lines; the sky places it.
	import type { HorizonView } from '../../through/types.ts';
	import { heightAt, layRange, type Fall, type Folds } from './range.ts';

	let {
		view,
		fall,
		tall,
		at,
		x
	}: {
		view: HorizonView;
		fall: Fall | null;
		/** How high a whole loan stands, in px. */
		tall: number;
		/** The place in hand, on the ruler's own measure. */
		at: number;
		x: (place: number) => number;
	} = $props();

	const uid = $props.id();
	/** The shore is where the near ground's ends are, so that no gap is seen between them. */
	const shore = $derived(view.height - view.ground + 2);
	const lay = $derived(layRange(fall, { width: view.width, tall, shore, x }));
	const post = $derived.by(() => {
		if (!fall) return null;
		const place = Math.max(fall.from, Math.min(fall.to, at));
		return { x: x(place), y: heightAt(fall, { tall, shore }, place) };
	});
</script>

{#snippet folded(folds: Folds, id: string)}
	<clipPath {id}><path d={folds.box} /></clipPath>
	<path class="bulk" d={folds.box} />
	<g clip-path="url(#{id})">
		<path class="mid" d={folds.mid} />
		<path class="dim" d={folds.shade} />
		<path class="lit" d={folds.lit} />
	</g>
{/snippet}

<svg class="dh-range" width={view.width} height={view.height}>
	{#each lay.cloud as d, i (i)}<path class="cloud" class:under={i === 0} {d} />{/each}
	<path class="shore" d="M0 {shore}H{view.width}V{shore + view.sag + 6}H0Z" />
	{#if lay.plan}<path class="plan" d={lay.plan} />{/if}
	{#if lay.cliff}
		<path class="mid" d={lay.cliff.face} />
		<path class="dim" d={lay.cliff.shade} />
	{/if}
	{#if lay.next}<g class="next">{@render folded(lay.next, `${uid}-n-${view.hour}`)}</g>{/if}
	{#if lay.done}{@render folded(lay.done, `${uid}-d-${view.hour}`)}{/if}
	{#if lay.ahead}<path class="edge ahead" d={lay.ahead} />{/if}
	{#if lay.edge}<path class="edge" d={lay.edge} />{/if}
	{#if post}
		<g class="post" transform="translate({post.x.toFixed(1)} 0)">
			<path class="halo" d="M0 {shore}V{post.y.toFixed(1)}" />
			<path class="stem" d="M0 {shore}V{post.y.toFixed(1)}" />
			<circle cy={post.y.toFixed(1)} r="5.5" />
		</g>
	{/if}
</svg>
