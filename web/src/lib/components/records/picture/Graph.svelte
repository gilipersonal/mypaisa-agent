<script lang="ts">
	import type { GraphDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<GraphDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
