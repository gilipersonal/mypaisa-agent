<script lang="ts">
	// One amount on the Admin center: Claude's in dollars, AWS's in pounds. With Hide amounts on it is the mask, the
	// figure and its length hidden, and a screen reader hears "hidden" (decision-admin.md: shares and meters stay).
	import type { Amt } from '#lib/api/admin.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { money } from './rich.ts';

	let { amt }: { amt: Amt } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on}<span class="mp-mask ad-mask" role="img" aria-label="hidden">&#8199;&#8199;</span>{:else}<span
		class="ad-num"
	>
		{money(amt)}
	</span>{/if}
