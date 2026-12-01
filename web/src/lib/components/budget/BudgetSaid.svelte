<script lang="ts">
	// Words with amounts in them (MA-96): each amount formatted at the door. In privacy mode a line's words keep only
	// their words, as the Budget board draws them; a title (`drop` off) keeps each amount as the mask.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { Said } from '#lib/wealth/forecast.ts';
	import { dropAmounts } from './said.ts';

	let { parts, drop = true }: { parts: readonly Said[]; drop?: boolean } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on && drop}{dropAmounts(parts)}{:else}{#each parts as part, n (n)}{#if part.fig}<Amount
				fig={part.fig}
			/>{:else}{part.text}{/if}{/each}{/if}
