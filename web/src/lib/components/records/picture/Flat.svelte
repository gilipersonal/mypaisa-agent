<script lang="ts">
	import type { FlatDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<FlatDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
