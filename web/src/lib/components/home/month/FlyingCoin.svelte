<script lang="ts">
	// An amount on its way from its row to the total (MA-481). It is drawn as every other figure is, so Hide amounts covers
	// it in flight, and it is for the eye alone.
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { Coin, LeavesShow } from './leaves-show.svelte.ts';

	let { coin, px, show }: { coin: Coin; px: number; show: Pick<LeavesShow, 'fly'> } = $props();
</script>

<div
	class="hm-coin"
	style:--fs="{px}px"
	aria-hidden="true"
	{@attach (node: HTMLElement) => {
		show.fly(node, coin);
	}}
>
	<span><Amount fig={coin.payout.gets} /></span>
</div>
