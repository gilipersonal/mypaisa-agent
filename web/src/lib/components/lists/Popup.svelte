<script lang="ts">
	// What opens over the page (MA-464, MA-465; the pick 1a): from 600 px a dialog, under it a sheet from the bottom, where
	// a swipe down on its grabber closes it. Escape closes it too, unless what it holds takes the key, and the focus goes
	// back to the button that opened it. Shared by a record's history and every long list.
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import '#lib/styles/history.css';

	let {
		label,
		title,
		testid,
		wide = false,
		open = $bindable(false),
		onEscape,
		onShut,
		children
	}: {
		/** The button's words: "Show all 14 files". */
		label: string;
		/** What it is called when read aloud: "Files". */
		title: string;
		testid?: string | undefined;
		wide?: boolean;
		open?: boolean;
		/** Takes Escape first; true when it did. */
		onEscape?: () => boolean;
		/** The reader closed it, rather than followed a link out of it. */
		onShut?: (() => void) | undefined;
		children: Snippet<[() => void]>;
	} = $props();

	function shut() {
		open = false;
		onShut?.();
	}

	let swipeFrom: number | undefined;
</script>

<Dialog.Root
	bind:open
	onOpenChange={(now: boolean) => {
		if (!now) onShut?.();
	}}
>
	<Dialog.Trigger class="ll-all" data-testid={testid}>
		{label}<ChevronRight class="lc" aria-hidden="true" />
	</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim vscrim" />
		<Dialog.Content
			class="mp hm {wide ? 'wide' : ''}"
			aria-label={title}
			onEscapeKeydown={(e: KeyboardEvent) => {
				if (onEscape?.()) e.preventDefault();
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
					if (swipeFrom !== undefined && e.clientY - swipeFrom > 60) shut();
					swipeFrom = undefined;
				}}
				onpointercancel={() => (swipeFrom = undefined)}
			>
				<div class="mp-grabber"></div>
			</div>
			{@render children(shut)}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
