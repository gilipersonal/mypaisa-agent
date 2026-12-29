<script lang="ts">
	// The card itself (MA-496, 1d), standing on a raft of logs at its mooring post, and the still water that gives it back.
	// A press turns it over. It carries the record's own name, whose it is, and on its back only what the record holds.
	import Face from './Face.svelte';
	import type { PartOf } from './parts.ts';
	import type { Place } from './place.ts';
	import { lap, octagon } from './water.ts';

	let {
		at,
		part,
		name,
		who,
		back,
		over,
		onturn,
		onlean
	}: {
		at: Place;
		part: PartOf;
		name: string;
		/** Whose name is on it. */
		who: string;
		/** What stands on its back, a line each. */
		back: readonly string[];
		/** It is turned over. */
		over: boolean;
		onturn: () => void;
		/** Where the pointer is on it, -1 to 1 each way; none when it has gone. */
		onlean: (to: { x: number; y: number } | undefined) => void;
	} = $props();

	const c = $derived(at.card);
	const logs = $derived({ width: 394 * c.s, height: 74 * c.s, left: -32 * c.s, top: c.height - 20 * c.s });
	const again = $derived(Math.max(0, Math.min(c.height * 0.62, at.height - c.y - c.height - 40 * c.s)));
	const N = 11;
	const ends = Array.from({ length: N }, (_, i) => 19.7 + i * 35.45);
	const gaps = Array.from(
		{ length: N - 1 },
		(_, i) => `M${String(30 + (i + 1) * 30.4)} 4L${String(2 + (i + 1) * 35.5)} 34`
	).join('');

	let from: { x: number; y: number } | undefined;
	let raft = $state<HTMLElement>();
	function lean(e: PointerEvent) {
		const r = raft?.getBoundingClientRect();
		if (!r?.width) return;
		const part1 = (n: number, start: number, size: number) =>
			Math.max(-1, Math.min(1, (n - start - size / 2) / (size / 2)));
		onlean({ x: part1(e.clientX, r.left, r.width), y: part1(e.clientY, r.top, r.height) });
	}
	function turn(e: MouseEvent) {
		// a finger that slid over it did not press it; a key has no place
		if (from && e.detail && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 9) return;
		onturn();
	}
</script>

<div
	class="cd-raft"
	style:left="{c.x}px"
	style:top="{c.y}px"
	style:width="{c.width}px"
	style:height="{c.height}px"
	style:--s={c.s}
	bind:this={raft}
	{@attach part('raft')}
>
	<div class="cd-again" style:top="{c.height + 40 * c.s}px" style:height="{again}px" aria-hidden="true">
		<div class="cd-face" style:height="{c.height}px"><Face /></div>
	</div>

	<svg
		class="cd-logs"
		width={logs.width}
		height={logs.height}
		style:left="{logs.left}px"
		style:top="{logs.top}px"
		viewBox="0 0 394 74"
		aria-hidden="true"
	>
		<path class="beam" d="M6 34H388V60H6Z" />
		<path class="l0" d="M30 4H364L392 34H2Z" />
		<path class="l1" d={gaps} />
		<path class="lsh" d="M44 8H350L372 27H22Z" />
		{#each ends as x, i (x)}
			<path class="e2" d={octagon(x, 50, 17.9)} />
			<path class="e{i % 2}" d={octagon(x, 49, 16.2)} />
			<path class="e3" d={octagon(x, 49, 10.4)} />
			<path class="e4" d={octagon(x, 49, 5)} />
		{/each}
		{#each [70, 306] as x (x)}
			<path class="rope" d="M{x + 4} 5L{x} 34V66M{x + 12} 5L{x + 8} 34V66" />
		{/each}
		<path class="w0" d="M58 16h46l5 13H50ZM290 16h46l8 13h-59Z" />
	</svg>

	<div class="cd-stand">
		<button
			type="button"
			class="cd-bank"
			class:over
			style:width="{c.width}px"
			style:height="{c.height}px"
			aria-pressed={over}
			aria-label={`The ${name}${who ? `, ${who}` : ''}. ${over ? `Its back: ${back.join('. ')}` : 'Turn it over'}`}
			onpointerenter={(e) => {
				if (e.pointerType !== 'touch') lean(e);
			}}
			onpointerdown={(e) => {
				from = { x: e.clientX, y: e.clientY };
				lean(e);
			}}
			onpointermove={lean}
			onpointerup={(e) => {
				if (e.pointerType === 'touch') onlean(undefined);
			}}
			onpointerleave={() => {
				onlean(undefined);
			}}
			onpointercancel={() => {
				onlean(undefined);
			}}
			onclick={turn}
			{@attach part('bank')}
		>
			<i class="cd-edge e1"></i>
			<i class="cd-edge e2"></i>
			<span class="cd-face front">
				<Face {part} />
				<b class="cd-name">{name}</b>
				<svg class="cd-near" viewBox="0 0 24 26">
					<path d="M4 9q3.6 4 0 8M9 6q6.2 7 0 14M14 3q8.8 10 0 20" />
				</svg>
				<svg class="cd-chip" viewBox="0 0 46 36">
					<rect class="c0" x=".8" y=".8" width="44.4" height="34.4" rx="6.5" />
					<path class="c2" d="M.8 12h15V.8h14V12h15.4V6.5Q45.2.8 38.7.8H7.3Q.8.8.8 6.5Z" />
					<path
						class="c1"
						d="M.8 12H16M.8 24H16M45.2 12H30M45.2 24H30M16 .8V12Q12 18 16 24V35.2M30 .8V12Q34 18 30 24V35.2M16 12H30M16 24H30"
					/>
				</svg>
				<!-- on the smallest one there is no room for it under the chip; the button says it -->
				{#if c.s >= 0.52}<span class="cd-who">{who}</span>{/if}
				<i class="cd-shine" {@attach part('shine')}></i>
			</span>
			<span class="cd-face back">
				<i class="cd-stripe"></i>
				<span class="cd-sign">{who}</span>
				<span class="cd-fine">
					{#each back as line (line)}<span>{line}</span>{/each}
				</span>
			</span>
		</button>
	</div>

	<!-- two blocks in front hold it up -->
	<svg
		class="cd-logs"
		width={logs.width}
		height={logs.height}
		style:left="{logs.left}px"
		style:top="{logs.top}px"
		viewBox="0 0 394 74"
		aria-hidden="true"
	>
		<path class="w1" d="M50 29h59v7H50ZM285 29h59v7h-59Z" />
		<path class="w2" d="M54 17h50l5 12H50ZM290 17h50l4 12h-59Z" />
	</svg>
	<svg
		class="cd-post"
		width={60 * c.s}
		height={150 * c.s}
		style:left="{c.width + 20 * c.s}px"
		style:top="{c.height - 82 * c.s}px"
		viewBox="0 0 60 150"
		aria-hidden="true"
	>
		<path class="q3" d="M-6 104Q10 122 24 74" />
		<path class="q0" d="M22 18H42V150H22Z" />
		<path class="q1" d="M34 18H42V150H34Z" />
		<path class="q2" d="M18 18L22 8H42L46 18Z" />
		<path class="q4" d="M20 62h24M20 68h24M20 74h24" />
		<path class="q5" d="M22 30H7M11 30V38" />
		<path class="lamp" d="M5 40H17V56H5Z" />
		<path class="q6" d="M3 40L7 36H15L19 40ZM3 56H19V59H3Z" />
	</svg>
	<svg
		class="cd-lap"
		width={logs.width + 30}
		height="16"
		style:left="{logs.left - 12}px"
		style:top="{c.height + 40 * c.s}px"
		aria-hidden="true"
	>
		<path d={lap(logs.width + 30)} />
	</svg>
</div>
