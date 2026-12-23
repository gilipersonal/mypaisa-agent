<script lang="ts">
	// A record's small picture in a list (MA-469, option 1c): a home with its loan as the part from the ground up, a flat
	// being built by the floors its loan has paid for, a deposit's steps to its last day, a tile for each part of the
	// payouts made, a price paid against the price now, an account's balances over what went in, a pension's own values or,
	// with one, its arch, a pension's income stepping up from nothing (MA-471), a policy's umbrella, a level of cash; a
	// dashed box holds a record with one figure. It says nothing the row's words do
	// not, so a screen reader skips it.
	import type { RowPic } from '#lib/wealth/trail.ts';

	let { pic }: { pic: RowPic } = $props();

	const share = $derived(pic.share ?? 0);
	const six = [0, 1, 2, 3, 4, 5];
	/** The balances across the box, the first at its left edge and the newest at its right. */
	const curve = $derived.by(() => {
		const points = pic.points ?? [];
		const step = points.length > 1 ? 40 / (points.length - 1) : 0;
		return points.map((p, i) => `${(4 + step * i).toFixed(1)} ${(44 - 36 * p).toFixed(1)}`);
	});
	/** A pension's values, two or more, its newest one's dot inside the box (MA-471). */
	const values = $derived.by(() => {
		const points = pic.points ?? [];
		const step = 38 / Math.max(points.length - 1, 1);
		return points.map((p, i) => ({ x: 4 + step * i, y: 42 - 34 * p }));
	});
	const newest = $derived(values.at(-1));
	const base = $derived(44 - 36 * Math.min(pic.base ?? 0, 1));
</script>

<svg class="minipic" viewBox="0 0 48 48" aria-hidden="true" data-pic={pic.kind}>
	{#if pic.kind === 'house'}
		<path class="m-fig" d="M3 23 24 5 45 23Z" />
		<rect class="m-fig" x="9" y="23" width="30" height="21" />
		<rect class="m-loan" x="9" y={44 - 21 * share} width="30" height={21 * share} />
	{:else if pic.kind === 'floors'}
		{#each six as i (i)}
			<rect class={(i + 1) / 6 <= share ? 'm-fig' : 'm-soft'} x="12" y={38 - i * 6.6} width="24" height="5" />
		{/each}
	{:else if pic.kind === 'steps'}
		{#each six as i (i)}
			<g class:m-next={(i + 0.5) / 6 > share}>
				<rect class="m-in" x={4 + i * 7} y="26" width="5.5" height="18" />
				{#if pic.up && i > 0}<rect class="m-up" x={4 + i * 7} y={25 - i * 3.4} width="5.5" height={i * 3.4} />{/if}
			</g>
		{/each}
	{:else if pic.kind === 'months'}
		{#each { length: 25 }, i (i)}
			<rect
				class={i / 25 < share ? 'm-up' : 'm-soft'}
				x={5 + (i % 5) * 8}
				y={5 + Math.floor(i / 5) * 8}
				width="6"
				height="6"
			/>
		{/each}
	{:else if pic.kind === 'block'}
		<rect class={pic.up === false ? 'm-down' : 'm-up'} x="6" y="6" width="36" height={38 * (1 - share)} />
		<rect class="m-in" x="6" y={6 + 38 * (1 - share)} width="36" height={38 * share} />
	{:else if pic.kind === 'account'}
		<path class={pic.up === false ? 'm-down' : 'm-up'} d="M4 44L{curve.join('L')}V44Z" />
		<path class="m-in" d="M4 44V{Math.max(base, 8)}L44 {base}V44Z" />
		<path class="m-line" d="M{curve.join('L')}" />
	{:else if pic.kind === 'pension' && newest && values.length > 1}
		<path class="m-line" d="M{values.map((v) => `${v.x.toFixed(1)} ${v.y.toFixed(1)}`).join('L')}" />
		<circle class="m-fig" cx={newest.x} cy={newest.y} r="4" />
	{:else if pic.kind === 'income'}
		<path class="m-line m-wait" d="M4 34H22" />
		<path class="m-line" d="M26 14H44" />
	{:else if pic.kind === 'pension'}
		<path class="m-fig" d="M7 45V21a17 17 0 0 1 34 0V45Z" />
		<path class="m-hole" d="M24 19a4.5 4.5 0 0 1 2.4 8.3L28 36H20l1.6-8.7A4.5 4.5 0 0 1 24 19Z" />
	{:else if pic.kind === 'policy'}
		<path class="m-fig" d="M24 6A20 18 0 0 1 44 24H4A20 18 0 0 1 24 6Z" />
		<path class="m-line" d="M24 24V38a4 4 0 0 0 8 0" />
	{:else if pic.kind === 'cash'}
		<rect class="m-soft" x="6" y="8" width="36" height="36" />
		<rect class="m-fig" x="6" y="20" width="36" height="24" />
	{:else}
		<rect class="m-gap" x="6" y="7" width="36" height="37" rx="5" />
		<rect class="m-fig" x="15" y="20" width="18" height="24" />
	{/if}
</svg>
