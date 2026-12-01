<script lang="ts">
	// One figure of money as it was recorded (£415,000, ₹4,60,000, $0.03), whatever the currency pill says. Under Hide
	// amounts it is the mask as Home draws it, its currency then the dots at one length (MA-95), and a screen reader
	// hears "hidden", never the figure.
	import type { Money } from '#lib/api/audit.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { figure, maskOf } from './view.ts';

	let { m }: { m: Money } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on}<span role="img" aria-label="hidden">{maskOf(m)}</span>{:else}{figure(m)}{/if}
