<script lang="ts">
	// What a tag's words mean (MA-491, 2a), opened by the tag itself: from 600 px a pop-up beside it, under 600 px a sheet
	// from the bottom, as the XIRR's chip does (bits-ui's Popover and Dialog: Escape, a tap outside or the close button
	// shuts it, and focus goes back to the tag). It says the word, what it means and the record's own sentence; on Assets it
	// also keeps the page to it.
	import { Dialog, Popover } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import X from '@lucide/svelte/icons/x';
	import { TestIDs } from '#lib/test-ids.ts';
	import { TAG_WORDS } from '#lib/wealth/tags.ts';
	import type { Meaning } from './meaning.ts';
	import { moveTags } from './move.ts';
	import TagMeanings from './TagMeanings.svelte';

	let {
		meanings,
		cls,
		face
	}: {
		meanings: readonly Meaning[];
		/** The button's classes. */
		cls: string;
		/** What stands on the button. */
		face: Snippet;
	} = $props();

	const phone = new MediaQuery('(max-width: 599px)', false);
	const name = $derived(meanings.map((m) => TAG_WORDS[m.id].word).join(' and '));

	let open = $state(false);
	let tag = $state<HTMLElement | null>(null);
	/** Its button moved the focus on: closing does not bring it back. */
	let gone = false;
	function left(e: Event) {
		if (gone) e.preventDefault();
		gone = false;
	}

	const moves = (node: Element) => {
		if (tag) moveTags(tag, { step: 90, hard: true });
		moveTags(node, { after: phone.current ? 240 : 90, step: 160, hard: true });
	};

	function go(act: () => void) {
		gone = true;
		open = false;
		act();
	}

	// A swipe down on the sheet closes it, as a sheet on the phone does.
	let swipeFrom: number | undefined;
	function swipeStart(event: PointerEvent) {
		if (event.pointerType !== 'mouse') swipeFrom = event.clientY;
	}
	function swipeEnd(event: PointerEvent) {
		if (swipeFrom !== undefined && event.clientY - swipeFrom > 60) open = false;
		swipeFrom = undefined;
	}
</script>

{#snippet shutSheet()}
	<Dialog.Close class="iconbtn rnd tg-x" aria-label="Close"><X class="lc" aria-hidden="true" /></Dialog.Close>
{/snippet}
{#snippet shutPop()}
	<Popover.Close class="iconbtn rnd tg-x" aria-label="Close"><X class="lc" aria-hidden="true" /></Popover.Close>
{/snippet}

{#if phone.current}
	<Dialog.Root bind:open>
		<Dialog.Trigger class={cls} data-testid={TestIDs.tag} bind:ref={tag}>{@render face()}</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay class="mp-scrim vscrim" />
			<Dialog.Content
				class="mp mp-sheet vsheet tg-pop tg-sheet"
				aria-label={name}
				onCloseAutoFocus={left}
				onpointerdown={swipeStart}
				onpointerup={swipeEnd}
				onpointercancel={() => (swipeFrom = undefined)}
			>
				<div class="mp-grabber" aria-hidden="true"></div>
				<TagMeanings {meanings} close={shutSheet} {go} {@attach moves} />
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else}
	<Popover.Root bind:open>
		<Popover.Trigger class={cls} data-testid={TestIDs.tag} bind:ref={tag}>{@render face()}</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				class="mp tg-pop tg-by"
				role="dialog"
				aria-label={name}
				side="bottom"
				align="start"
				alignOffset={-12}
				sideOffset={2}
				collisionPadding={12}
				onCloseAutoFocus={left}
			>
				<TagMeanings {meanings} close={shutPop} {go} {@attach moves} />
			</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
{/if}
