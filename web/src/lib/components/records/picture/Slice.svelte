<script lang="ts">
	import type { SliceDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<SliceDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
