<script lang="ts">
	// The columns at a graph's end (MA-489), and on a phone the sum they make under it. One is pressed as any part of a
	// picture is, and lights its figure. What is there now is split by what is inside the account, where that is known.
	import type { InsidePart } from '#lib/wealth/records.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Money from '../Money.svelte';
	import { figSaid } from '../parts.ts';
	import Hit from './Hit.svelte';
	import { bareFig, endsOf, inOneRow, signOf, summed, toneOf, type Col } from './graph-columns.ts';
	import { swatchOf } from './graph-rows.ts';
	import { travel } from './graph-travel.ts';
	import type { PicState } from './pic.svelte.ts';

	let {
		cols,
		cut,
		pic,
		masked,
		width,
		keys,
		inside = [],
		part
	}: {
		cols: readonly Col[];
		/** The plot's scale starts over nothing. */
		cut: boolean;
		pic: PicState;
		masked: boolean;
		width: number;
		/** The places kept for them; as many as there are, without it. */
		keys?: readonly Col['key'][] | undefined;
		inside?: readonly InsidePart[];
		part: 'cols' | 'sum';
	} = $props();

	const last = $derived(cols.length - 1);
	/** Each part of what is inside, from the foot up. */
	const parts = $derived(
		inside.map((p, i) => ({
			from: inside.slice(0, i).reduce((sum, q) => sum + (q.share ?? 0), 0),
			share: p.share ?? 0,
			tone: swatchOf(p, i)
		}))
	);
	const places = $derived(
		(keys ?? cols.map((c) => c.key)).map((k) => ({ key: k, i: cols.findIndex((c) => c.key === k) }))
	);
	/** Where one ends the next begins: the foot of what was taken away, the head of what was added. */
	const jointOf = (c: Col): number => {
		const at = endsOf(c, cut);
		return signOf(c, false) === '−' ? at.from : at.to;
	};
	const before = (at: number): Col | undefined => cols[places.slice(0, at).findLast((p) => p.i >= 0)?.i ?? -1];
	/** Two by two there is no sign between the figures, so each keeps its own. */
	const sums = $derived(summed(cols, masked));
	const two = $derived(!inOneRow(sums, width, masked));
	const keyOf = (c: Col) => c.lights ?? c.key;
</script>

{#if part === 'cols'}
	<div class="gk-cols" style:--n={places.length}>
		{#each places as p, k (p.key)}
			{@const c = cols[p.i]}
			{@const i = p.i}
			<div class="gc-c">
				{#if c}
					{@const at = endsOf(c, cut)}
					<i
						class="gc {toneOf(c)}"
						class:sup={c.sup}
						class:on={pic.is(keyOf(c))}
						class:split={i === last && !at.top && parts.length > 0}
						style:bottom="{at.from * 100}%"
						style:height="{(at.to - at.from) * 100}%"
						style:--i={i}
						use:travel={{ from: at.from, to: at.to, still: pic.scrubbing }}
						aria-hidden="true"
					>
						{#if i === last && !at.top}
							{#each parts as q, n (n)}
								<i class="sh {q.tone}" style:bottom="{q.from * 100}%" style:height="{q.share * 100}%"></i>
							{/each}
						{/if}
					</i>
					{#if i < last}<i class="gc-j" style:bottom="{jointOf(c) * 100}%" aria-hidden="true"></i>{/if}
					<b class="gc-f {toneOf(c)}" style:bottom="{at.to * 100}%" style:--i={i} aria-hidden="true">
						<Money fig={c.fig} />
					</b>
					<span class="gc-n" aria-hidden="true">{c.label}</span>
					<Hit
						{pic}
						key={keyOf(c)}
						label="{c.label}: {figSaid(c.fig, masked)}"
						style="left:0;right:0;top:-16px;bottom:-40px"
					/>
				{:else}
					{@const b = before(k)}
					{#if b}<i class="gc-j whole" style:bottom="{jointOf(b) * 100}%" aria-hidden="true"></i>{/if}
				{/if}
			</div>
		{/each}
	</div>
{:else}
	<div class="gk-sum" class:two>
		{#each sums as c, i (c.key)}
			{#if i > 0}<span class="gk-op" aria-hidden="true">{signOf(c, i === sums.length - 1)}</span>{/if}
			<button
				type="button"
				class="gk-sm"
				class:is-lit={pic.is(keyOf(c))}
				aria-pressed={pic.is(keyOf(c))}
				data-testid={TestIDs.pictureSum}
				data-key={keyOf(c)}
				onclick={(e) => {
					pic.press(keyOf(c), e.currentTarget);
				}}
			>
				<b class={toneOf(c)}><Money fig={two ? c.fig : bareFig(c.fig)} /></b>
				<span>{c.label}</span>
			</button>
		{/each}
	</div>
{/if}
