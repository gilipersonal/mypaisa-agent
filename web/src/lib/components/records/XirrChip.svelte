<script lang="ts">
	// The method chip on a record (MA-217, round 2's 2c; board Web v4 · Assets and debts 1a, t4, 24 to 28): "XIRR 10.7% ·
	// From pay-ins", "XIRR 18.8% · From valuations", "XIRR 6% · Default" in amber, or "XIRR · Not worked out". It is the
	// button that opens how the XIRR is worked out: from 600 px a popover under the chip (bits-ui's Popover), under 600 px
	// a sheet from the bottom (bits-ui's Dialog, as the header's pills do). Escape, a tap outside or the close button
	// shuts it, and focus goes back to the chip. A 26 px chip with a 44 px target. In the list the same words are a mark,
	// never a button (S18: a row is one link with no control inside it).
	import { Dialog, Popover } from 'bits-ui';
	import { MediaQuery } from 'svelte/reactivity';
	import X from '@lucide/svelte/icons/x';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { XirrChip } from '#lib/wealth/records.ts';
	import RecIcon from './RecIcon.svelte';
	import XirrWorking from './XirrWorking.svelte';

	let {
		chip,
		small = false
	}: {
		chip: XirrChip;
		/** Under its own figure on an account's returns (MA-459), where it says only how the figure came. */
		small?: boolean;
	} = $props();

	const shell = useShell();
	/** Under 600 px the working is a sheet from the bottom. */
	const phone = new MediaQuery('(max-width: 599px)', false);
	let open = $state(false);

	const tone = $derived(`${chip.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}${small ? ' chip-s' : ''}`);
	/** Its name says XIRR where its words do not: "XIRR, From pay-ins. How it is worked out". */
	const label = $derived(`${chip.text.startsWith('XIRR') ? '' : 'XIRR, '}${chip.text}. How it is worked out`);
	const NAME = 'How this XIRR is worked out';

	/** The offer: the working closes (focus back on the chip), then the chat opens on the record with its ask. */
	function offer(ask: string) {
		open = false;
		shell.openChat(ask);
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

{#snippet face()}
	<RecIcon name="info" small />{chip.text}
{/snippet}

{#if phone.current}
	<Dialog.Root bind:open>
		<Dialog.Trigger class="mp-chip mchip {tone}" aria-label={label} data-testid={TestIDs.xirrChip}>
			{@render face()}
		</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay class="mp-scrim vscrim" />
			<Dialog.Content
				class="mp-sheet vsheet xw-sheet"
				aria-label={NAME}
				onpointerdown={swipeStart}
				onpointerup={swipeEnd}
				onpointercancel={() => (swipeFrom = undefined)}
			>
				<div class="mp-grabber" aria-hidden="true"></div>
				<XirrWorking working={chip.working} onOffer={offer}>
					{#snippet close()}
						<Dialog.Close class="iconbtn rnd" aria-label="Close"><X class="lc" aria-hidden="true" /></Dialog.Close>
					{/snippet}
				</XirrWorking>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else}
	<Popover.Root bind:open>
		<Popover.Trigger class="mp-chip mchip {tone}" aria-label={label} data-testid={TestIDs.xirrChip}>
			{@render face()}
		</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				class="xw-pop"
				role="dialog"
				aria-label={NAME}
				side="bottom"
				align="start"
				sideOffset={10}
				collisionPadding={16}
			>
				<XirrWorking working={chip.working} onOffer={offer}>
					{#snippet close()}
						<Popover.Close class="iconbtn rnd" aria-label="Close"><X class="lc" aria-hidden="true" /></Popover.Close>
					{/snippet}
				</XirrWorking>
			</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
{/if}
