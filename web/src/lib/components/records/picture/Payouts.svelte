<script lang="ts">
	import type { PayoutsDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';

	let { draw }: DrawProps<PayoutsDraw> = $props();
</script>

<div data-draw={draw.kind}></div>
