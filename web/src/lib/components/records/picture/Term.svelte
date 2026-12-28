<script lang="ts">
	import type { TermDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<TermDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
