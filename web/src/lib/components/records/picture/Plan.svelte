<script lang="ts">
	import type { PlanDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<PlanDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
