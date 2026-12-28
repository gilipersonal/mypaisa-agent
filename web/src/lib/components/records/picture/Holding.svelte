<script lang="ts">
	import type { HoldingDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<HoldingDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
