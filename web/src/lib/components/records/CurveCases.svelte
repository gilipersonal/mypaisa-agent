<script lang="ts">
	// For the tests only (MA-459): the balance curve at a given width, on a range, a balance or a struck range pressed,
	// under Hide amounts on or off, so a test can render it and read what a member sees and hears.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { CurveRangeId, CurveSection } from '#lib/wealth/curve.ts';
	import BalanceCurve from './BalanceCurve.svelte';

	let {
		section,
		width = 320,
		level = 3,
		range,
		reading,
		asked,
		on = false
	}: {
		section: CurveSection;
		width?: number;
		level?: 2 | 3;
		range?: CurveRangeId;
		reading?: number;
		asked?: CurveRangeId;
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

<BalanceCurve {section} {width} {level} {range} {reading} {asked} />
