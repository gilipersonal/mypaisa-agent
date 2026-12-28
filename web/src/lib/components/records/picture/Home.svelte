<script lang="ts">
	import type { HomeDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<HomeDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
