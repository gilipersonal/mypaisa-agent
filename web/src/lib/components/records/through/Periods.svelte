<script lang="ts">
	// What an account or a pension came to in each stretch of time (MA-501): the figures its graph said, now that the page has
	// none. A stretch the record cannot answer for is struck, and says why when it is pressed.
	import { maskSaid } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { GraphCol, GraphRead } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';

	interface Range {
		id: string;
		label: string;
		/** Why it cannot be read: "the first value on record is Mon 6 Jan 2025". */
		off?: string;
	}
	let {
		ranges,
		start,
		reads
	}: {
		ranges: readonly Range[];
		/** The one it opens on. */
		start: string;
		reads: readonly GraphRead[];
	} = $props();

	const privacy = usePrivacy();
	let pressed = $state<string | undefined>();
	const shown = $derived(pressed ?? start);
	/** Money in adds and money out takes away; the api's own sign stands where it sent one. */
	const SIGNS: Partial<Record<GraphCol['key'], string>> = { in: '+', out: '−' };
	const range = $derived(ranges.find((r) => r.id === shown));
	const cols = $derived(
		(reads.find((r) => r.range === shown && r.day === undefined)?.cols ?? []).filter(
			// nothing taken out is not said; hidden, its place would tell that nothing was
			(c) => privacy.on || c.key !== 'out' || !/^[0.]+$/.test(c.fig.amount)
		)
	);
</script>

<div class="ap-per">
	<div class="mp-seg" role="group" aria-label="How far back">
		{#each ranges as r (r.id)}
			<button
				type="button"
				class="mp-seg-i"
				class:on={shown === r.id}
				class:off={r.off !== undefined}
				aria-pressed={shown === r.id}
				aria-label={r.off === undefined ? undefined : `${r.label}: ${r.off}`}
				data-testid={TestIDs.curveRange}
				data-range={r.id}
				onclick={() => {
					pressed = r.id;
				}}
			>
				<span>{r.label}</span>
			</button>
		{/each}
	</div>
	{#if range?.off !== undefined}
		<p class="ap-note">{range.label}: {range.off}.</p>
	{:else}
		<dl class="ap-pairs">
			{#each cols as c (c.key)}
				<div>
					<dt>{maskSaid(c.label, privacy.on)}</dt>
					<dd class:mp-up={c.good === true} class:mp-dq={c.good === false}>
						<Money fig={{ pre: SIGNS[c.key] ?? '', ...c.fig }} />
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
</div>
