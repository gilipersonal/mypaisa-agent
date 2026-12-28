<script lang="ts">
	// What an asset's page opens over itself (MA-489, 1a): a figure to correct, what is not on record, its events, a note.
	// The manners are the long lists' (Popup.svelte): from 600 px a dialog in the middle, under it a sheet from the bottom
	// that a swipe down on its grabber closes; Escape closes it, and the focus goes back to what opened it. It is as tall
	// as what it holds, and it scrolls inside.
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import '#lib/styles/history.css';

	let {
		title,
		back,
		onShut,
		children
	}: {
		title: string;
		/** Gives the focus back to what opened it. */
		back: () => void;
		onShut: () => void;
		children: Snippet;
	} = $props();

	let swipeFrom: number | undefined;
</script>

<Dialog.Root
	open
	onOpenChange={(now: boolean) => {
		if (!now) onShut();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim vscrim" />
		<Dialog.Content
			class="mp hm pg-pop"
			aria-describedby={undefined}
			onCloseAutoFocus={(e: Event) => {
				e.preventDefault();
				back();
			}}
		>
			<div
				class="hgrab"
				aria-hidden="true"
				onpointerdown={(e) => {
					swipeFrom = e.clientY;
					e.currentTarget.setPointerCapture(e.pointerId);
				}}
				onpointerup={(e) => {
					if (swipeFrom !== undefined && e.clientY - swipeFrom > 60) onShut();
					swipeFrom = undefined;
				}}
				onpointercancel={() => (swipeFrom = undefined)}
			>
				<div class="mp-grabber"></div>
			</div>
			<div class="pg-pop-h">
				<Dialog.Title level={2} class="mp-t3 m-0">{title}</Dialog.Title>
				<Dialog.Close class="iconbtn rnd" aria-label="Close"><X class="lc" aria-hidden="true" /></Dialog.Close>
			</div>
			<div class="pg-pop-b adp">{@render children()}</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
