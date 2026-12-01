<script lang="ts">
	// Before and after, never by colour alone: the arrow is drawn, and a screen reader hears "became".
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import type { Value } from '#lib/api/audit.ts';
	import Said from './Said.svelte';

	let { before, after }: { before: Value; after: Value } = $props();
</script>

<span class="au-ba">
	<span class="au-ba-b"><Said words={[before]} /></span><ArrowRight class="lc au-ba-ar" aria-hidden="true" /><span
		class="sr-only"
	>
		became
	</span><span class="au-ba-a"><Said words={[after]} /></span>
</span>
