<script lang="ts" module>
	/** One part of an island: whose, where, or how soon. */
	export interface Cell {
		id: string;
		label: string;
		fig: Fig;
		/** Its part of the island, 0 to 1. */
		share: number;
	}
</script>

<script lang="ts">
	// An island's parts side by side (MA-497, 3a): each says its figure, the line under it is its part of the island from
	// zero, and a press keeps the records to it. With amounts hidden every line is whole, for a part would tell.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import Money from '../Money.svelte';
	import { tooLong } from './find.ts';

	let {
		label,
		cells,
		chosen,
		even = false,
		onpick
	}: {
		label: string;
		cells: readonly Cell[];
		chosen: string | undefined;
		even?: boolean | undefined;
		onpick: (id: string) => void;
	} = $props();
	const privacy = usePrivacy();
	const same = $derived(even || privacy.on);
	/** Three share a line; one, two or four have half of it each at the least. */
	const short = $derived(
		tooLong(
			cells.map((c) => c.fig),
			cells.length === 3 ? 8 : 12
		)
	);
</script>

<div class="asl-cells" role="group" aria-label={label}>
	{#each cells as c (c.id)}
		<button
			type="button"
			class="asl-c"
			aria-pressed={chosen === c.id}
			data-testid={TestIDs.isleKeep}
			data-keep={c.id}
			onclick={() => {
				onpick(c.id);
			}}
		>
			<span class="asl-c-n">{c.label}</span>
			<b><Money fig={c.fig} {short} /></b>
			<i style:transform="scaleX({(same ? 1 : Math.max(0.015, c.share)).toFixed(4)})"></i>
		</button>
	{/each}
</div>
