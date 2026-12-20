<script lang="ts">
	// For the tests only (MA-445): one record chart laid out at a given width, under Hide amounts on or off, so a test can
	// render it and measure every label it prints.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { LineChart as Chart } from '#lib/wealth/records.ts';
	import LineChart from './LineChart.svelte';

	let {
		chart,
		width,
		large = false,
		on = false
	}: { chart: Chart; width: number; large?: boolean; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<LineChart {chart} {width} {large} />
