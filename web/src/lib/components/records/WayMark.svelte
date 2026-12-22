<script lang="ts">
	// What a payment was, as a mark before its words (MA-468): an investment, a withdrawal or a fee, each in its own
	// colour and with its own icon, so colour is never the only sign. The words beside it say it, so a screen reader
	// skips it.
	import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
	import ArrowUpFromLine from '@lucide/svelte/icons/arrow-up-from-line';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import type { PaymentWay } from '#lib/wealth/curve.ts';

	let { way, small = false }: { way: PaymentWay; small?: boolean } = $props();
</script>

<span class="wm way-{way}" class:wm-s={small} aria-hidden="true">
	{#if way === 'in'}<ArrowDownToLine class="lc" />{:else if way === 'out'}<ArrowUpFromLine
			class="lc"
		/>{:else}<ReceiptText class="lc" />{/if}
</span>
