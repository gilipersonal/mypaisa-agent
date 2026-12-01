<script lang="ts">
	// A change's dialog (Web v4 · Admin center 1a, MA-32 1a): the chat sheet's own window from 600 px, centred in the
	// page beside the sidebar with the page dimmed and the sidebar not; under 600 px a sheet from the foot of the window.
	// It says what the change does, then its Confirm it's you part, which is its Confirm. It opens with the focus on the
	// action that changes nothing (Cancel, or Keep it); Tab stays inside; Esc, Close or a click on the dimmed page is
	// that action; on close the focus goes back to what opened it. Under Reduce Motion it fades in place.
	import { Dialog } from 'bits-ui';
	import type { Component, Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';

	let {
		title,
		icon,
		tone = 'neutral',
		safe = 'Cancel',
		onclose,
		children,
		foot
	}: {
		title: string;
		icon?: Component<{ class?: string; 'aria-hidden'?: 'true' }> | undefined;
		tone?: 'neutral' | 'alert' | 'add';
		/** The action that changes nothing: Cancel, Keep it, Close or Done. */
		safe?: string;
		onclose: () => void;
		children: Snippet;
		/** Buttons before the safe one, at the foot. */
		foot?: Snippet;
	} = $props();

	let content: HTMLElement | null = $state(null);
	const Icon = $derived(icon);
</script>

<Dialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o) onclose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim ad-dim" />
		<Dialog.Content
			class="mp ad-dlg"
			bind:ref={content}
			onOpenAutoFocus={(e: Event) => {
				const safeButton = content?.querySelector<HTMLElement>('[data-safe]');
				if (safeButton) {
					e.preventDefault();
					safeButton.focus();
				}
			}}
		>
			<div class="ad-grab" aria-hidden="true"><i></i></div>
			<div class="ad-dlg-h">
				{#if Icon}<span class="ad-tile ad-{tone}"><Icon class="lc" aria-hidden="true" /></span>{/if}
				<Dialog.Title class="mp-hl ad-ttl">{title}</Dialog.Title>
				<Dialog.Close class="iconbtn ad-x" aria-label="Close"><X class="lc" aria-hidden="true" /></Dialog.Close>
			</div>
			<div class="ad-dlg-b">{@render children()}</div>
			<div class="ad-dlg-f">
				{@render foot?.()}
				<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" data-safe onclick={onclose}>{safe}</button>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
