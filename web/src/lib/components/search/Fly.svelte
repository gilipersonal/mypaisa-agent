<script lang="ts">
	// The picture in the air (MA-502): drawn once, large, and only moved, over everything, from its line to its place.
	import { Portal } from 'bits-ui';
	import { untrack } from 'svelte';
	import Pic from '#lib/pictures/Pic.svelte';
	import Isle from '../debts/isle/Isle.svelte';
	import { frames } from '../sheets/hands.ts';
	import { fly, type Square } from './flight.ts';
	import type { FindPic } from './types.ts';

	let {
		pic,
		from,
		to,
		onland,
		ongone
	}: {
		pic: FindPic;
		from: Square;
		/** Where its place is now. */
		to: () => Square | null;
		onland: () => void;
		/** It has faded, and may go from the page. */
		ongone: () => void;
	} = $props();

	const SIDE = 420;
	function aloft(node: HTMLElement) {
		let gone = false;
		fly({
			from,
			to,
			put: ({ x, y, w }) => {
				node.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(w / SIDE).toFixed(4)})`;
			},
			done: () => {
				if (gone) return;
				onland();
				const fade = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
				fade.onfinish = ongone;
			},
			frame: (f) => {
				frames.frame((now) => {
					if (!gone) f(now);
				});
			}
		});
		return () => {
			gone = true;
		};
	}
</script>

<Portal>
	<div class="fnd-fly {pic.paint}" aria-hidden="true" {@attach (node: HTMLElement) => untrack(() => aloft(node))}>
		{#if pic.debt}<Isle {...pic.debt} size={SIDE} />{:else}<Pic what={pic.what} look={pic.look} size={SIDE} />{/if}
	</div>
</Portal>
