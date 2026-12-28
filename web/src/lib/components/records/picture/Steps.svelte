<script lang="ts">
	import type { StepsDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<StepsDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
