<script lang="ts">
	// "Look inside": the mountain cut open at the walker's month (MA-496, 1d). It parts from the post both ways, and the
	// four figures come after it, each tied to its bed. A picture of the pair in the sheet, which says the same in words.
	import type { MonthNo, RidgeView } from '../parts.ts';
	import type { Bed, SplitPart } from '../bits/split.ts';
	import Money from '#lib/components/records/Money.svelte';
	import { cutOf, tagsOf } from './cut.ts';
	import type { Way } from './walk.ts';

	let {
		way,
		view,
		at,
		parts,
		wide,
		room
	}: {
		way: Way;
		view: RidgeView;
		at: MonthNo;
		/** The four figures at this month, those that are there. */
		parts: readonly SplitPart[];
		wide: boolean;
		/** The right edge the tags may stand to. */
		room: number;
	} = $props();

	const uid = $props.id();
	const roof = $derived(wide ? 30 : 22);
	const shape = $derived(cutOf(way, view, roof));
	const x = $derived(view.x(at));

	const SAYS: Record<Bed, string> = {
		off: 'off the loan',
		interest: 'interest paid',
		'to-come': 'interest to come',
		left: 'loan left'
	};
	/** Their widths as drawn, for a tag stands clear of the post and of the edge. */
	let widths = $state<Partial<Record<Bed, number>>>({});
	const tags = $derived(
		tagsOf({
			way,
			view,
			roof,
			at,
			wide: Object.fromEntries(parts.map((p) => [p.bed, widths[p.bed] ?? 150])),
			high: 28,
			room
		})
	);
</script>

{#if shape}
	<div class="dl-cut" aria-hidden="true" style:--x="{x}px" style:--w="{view.width}px">
		<svg class="dl-beds" width={view.width} height={view.height}>
			<defs>
				{#each ['off', 'interest'] as bed (bed)}
					<pattern
						id="{uid}-{bed}"
						width="7"
						height="7"
						patternUnits="userSpaceOnUse"
						patternTransform="rotate(45)"
						class="dl-weave {bed}"
					>
						<rect width="7" height="7" />
						<path d="M0 0V7" />
					</pattern>
				{/each}
				<clipPath id="{uid}-walked"><rect x="-6" y="0" width={Math.max(0, x + 6)} height={view.height} /></clipPath>
				<clipPath id="{uid}-loan"><path d={shape.beds.left} /></clipPath>
			</defs>
			<path class="roof" d={shape.edges.roof} />
			<g clip-path="url(#{uid}-walked)">
				<path d={shape.beds.interest} fill="url(#{uid}-interest)" />
				<path d={shape.beds.off} fill="url(#{uid}-off)" />
				<path class="edge" d="{shape.edges.interest} {shape.edges.roof}" />
			</g>
			<path class="left" d={shape.beds.left} />
			<path class="course" d={shape.courses} clip-path="url(#{uid}-loan)" />
			<path class="to-come" d={shape.beds['to-come']} />
			<path class="drift" d={shape.drift} />
			<path class="edge" d="{shape.edges.left} {shape.edges.toCome}" />
		</svg>
		<div class="dl-mark">
			<i class="dl-post" style:top="{shape.roof}px" style:height="{shape.ground - shape.roof}px"></i>
			<svg width={view.width} height={view.height}>
				{#each tags as t (t.bed)}
					<path d="M{t.from.x} {t.from.y} L{t.side === 'right' ? t.x : t.x + (widths[t.bed] ?? 150)} {t.y}" />
					<circle cx={t.from.x} cy={t.from.y} r="4" />
				{/each}
			</svg>
			{#each parts as p (p.bed)}
				{@const t = tags.find((one) => one.bed === p.bed)}
				<span
					class="dl-tag"
					class:gone={!t}
					bind:offsetWidth={widths[p.bed]}
					style:translate="{t?.x ?? 0}px calc({t?.y ?? 0}px - 50%)"
				>
					<b><Money fig={p.fig} /></b>
					{SAYS[p.bed]}
				</span>
			{/each}
		</div>
	</div>
{/if}
