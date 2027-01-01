<script lang="ts">
	// The ruler of dates along the edge of the near ground (MA-501, MA-505): a slider with a mark for everything that
	// happened. A press goes there, a drag goes along with the finger and comes to rest on a mark or a whole place, and the
	// arrow keys go one at a time. It is drawn on the same edge as the ground (`edge.ts`), so it always lies on the grass.
	import './through.css';
	import Grip from '@lucide/svelte/icons/chevrons-left-right';
	import { ThroughIDs } from './ids.ts';
	import { keyTo, layRuler } from './ruler.ts';
	import { clamp } from './sums.ts';
	import type { RulerProps } from './types.ts';

	let {
		max,
		at,
		today,
		marks,
		label,
		valuetext,
		jump = 4,
		onmove,
		scale,
		from,
		to,
		flows,
		blank = false,
		pad = 96,
		roomy = true
	}: RulerProps = $props();

	/** How long the way takes: to where a finger pressed, back to a mark, and by a key. */
	const PRESS = 560;
	const SETTLE = 240;
	const KEY = 340;
	const SLOP = 5;

	let width = $state(0);
	let rail = $state<HTMLElement>();
	let held: { id: number; x: number; far: boolean } | null = null;
	const lay = $derived(layRuler({ max, today, marks, scale, from, to, flows, width, pad, roomy }));
	const place = $derived(clamp(at, 0, max));
	const now = $derived(Math.round(place));
	const x = $derived(lay.x(place));

	function under(e: PointerEvent): number {
		return lay.place(e.clientX - (rail?.getBoundingClientRect().left ?? 0));
	}
	function down(e: PointerEvent): void {
		if (held || (e.pointerType === 'mouse' && e.button !== 0)) return;
		held = { id: e.pointerId, x: e.clientX, far: false };
		try {
			rail?.setPointerCapture(e.pointerId);
		} catch {
			// the pointer has gone already: the next event says so
		}
	}
	function move(e: PointerEvent): void {
		if (held?.id !== e.pointerId || (!held.far && Math.abs(e.clientX - held.x) < SLOP)) return;
		held.far = true;
		onmove(under(e), 0);
	}
	function up(e: PointerEvent): void {
		const h = held;
		if (h?.id !== e.pointerId) return;
		held = null;
		// taken by the page, as when it scrolls: a drag still has to come to rest, a press was none
		if (h.far) onmove(lay.snap(place), SETTLE);
		else if (e.type === 'pointerup') onmove(lay.snap(under(e)), PRESS);
	}
	function key(e: KeyboardEvent): void {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const next = keyTo(e.key, at, max, jump);
		if (next === null) return;
		e.preventDefault();
		onmove(next, KEY);
	}
</script>

<div
	class="thr-rail"
	class:many={!roomy && marks.length > 8}
	role="slider"
	tabindex="0"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={max}
	aria-valuenow={now}
	aria-valuetext={valuetext(now)}
	data-testid={ThroughIDs.ruler}
	bind:this={rail}
	bind:clientWidth={width}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={up}
	onkeydown={key}
>
	{#if width}
		<svg {width} height="104" aria-hidden="true">
			<path class="line" class:to={blank} d={lay.gone} />
			{#if lay.ahead}<path class="line to" d={lay.ahead} />{/if}
			{#if lay.paid}<path class="pay" d={lay.paid} />{/if}
			{#if lay.out}<path class="pay out" d={lay.out} />{/if}
			{#if lay.next}
				<path class="tick to" d={lay.next} />
				<path class="tick in" d={lay.next} />
			{/if}
			<path class="tick" d={lay.done} />
			<path class="now" d={lay.flag.d} />
			<text class="td" x={lay.flag.x} y={lay.flag.y} text-anchor={lay.flag.end ? 'end' : 'start'}>Today</text>
			{#each lay.words as word (word.at)}
				<text x={word.x} y={word.y} text-anchor="middle">{word.short}</text>
				{#if word.sub}<text class="sub" x={word.x} y={word.y + 17} text-anchor="middle">{word.sub}</text>{/if}
			{/each}
		</svg>
		<i
			class="thr-knob"
			style:transform="translate3d({(x - 16).toFixed(1)}px, {(lay.y(x) - 16).toFixed(1)}px, 0)"
			aria-hidden="true"
		>
			<Grip />
		</i>
	{/if}
</div>
