<script lang="ts">
	// For the tests only (MA-446): the bar of parts with a part chosen or none, on Assets or Debts, with a way to a
	// member's view or none, or a run-off held at a month, under Hide amounts on or off, so a test can render it and read
	// what a member sees and hears.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { LineChart as Line, RunoffChart } from '#lib/wealth/records.ts';
	import LineChart from './LineChart.svelte';
	import PartsChart from './PartsChart.svelte';
	import type { PartSwitch, PartsChart as Parts } from './parts.ts';

	let {
		parts,
		line,
		chosen,
		split,
		reading,
		page = 'assets',
		views = true,
		on = false
	}: {
		parts?: Parts;
		line?: Line | RunoffChart;
		chosen?: string;
		split?: PartSwitch['id'];
		reading?: number;
		page?: 'assets' | 'debts';
		/** Whether the page can show a member's view (the head's view pill). */
		views?: boolean;
		on?: boolean;
	} = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

{#if parts}<PartsChart chart={parts} {page} onview={views ? () => undefined : undefined} {chosen} {split} />{/if}
{#if line}<LineChart chart={line} onHero {reading} />{/if}
