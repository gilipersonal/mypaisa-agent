<script lang="ts">
	// For the tests only (MA-471): how a pension grew at a given width, on a range, a value read or a struck range
	// pressed, and a row of the Assets page, under Hide amounts on or off, so a test reads what a member sees and hears.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { GrewRangeId, GrewSection } from '#lib/wealth/pension.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import GrewCurve from './GrewCurve.svelte';
	import RecordRow from './RecordRow.svelte';

	let {
		section,
		row,
		width = 320,
		range,
		reading,
		asked,
		on = false
	}: {
		section?: GrewSection;
		row?: ListRow;
		width?: number;
		range?: GrewRangeId;
		reading?: number;
		asked?: GrewRangeId;
		on?: boolean;
	} = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (on ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
</script>

{#if section}<GrewCurve {section} id="g" {width} {range} {reading} {asked} />{/if}
{#if row}<RecordRow {row} base="/assets" chosen={undefined} />{/if}
