<script lang="ts">
	// The line under a graph (MA-489, MA-501): the range that is drawn, the value being read, or the figure that was pressed.
	// It is read out, but not at each step of a finger or an arrow: the graph's own slider says those.
	import { TestIDs } from '#lib/test-ids.ts';
	import Bits from '../Bits.svelte';
	import type { PicState } from './pic.svelte.ts';

	let { pic }: { pic: PicState } = $props();
</script>

<p class="gk-say" data-testid={TestIDs.curveReading} aria-live={pic.scrubbing ? 'off' : 'polite'}>
	<Bits bits={pic.says} />
</p>
