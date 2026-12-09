<script lang="ts">
	// Words a member typed, or a quote of them (MA-372): with Hide amounts on, each amount in them behind its mask, the
	// ones the chat read as money (`spans`) and the ones the money words' rules find (`saidParts`). A screen reader hears
	// "hidden", never the figure, as the boards draw it: `role="img" aria-label="hidden"` (R1-f6).
	import { saidParts, type Span } from '#lib/privacy/mask.ts';

	let { text, privacy, spans = [] }: { text: string; privacy: boolean; spans?: readonly Span[] | undefined } = $props();
	const parts = $derived(saidParts(text, privacy, spans));
</script>

{#each parts as part, n (n)}{#if part.hidden}<span role="img" aria-label="hidden">
			{part.text}
		</span>{:else}{part.text}{/if}{/each}
