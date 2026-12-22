<script lang="ts">
	// The method chip on a record (MA-217, round 2's 2c; board Web v4 · Assets and debts 1a, t4, 24 to 28): "XIRR 10.7% ·
	// From pay-ins", "XIRR 18.8% · From valuations", "XIRR 6% · Default" in amber, or "XIRR · Not worked out". It is the
	// button that opens how the XIRR is worked out: from 600 px a popover under the chip (bits-ui's Popover), under 600 px
	// a sheet from the bottom (bits-ui's Dialog, as the header's pills do). Escape, a tap outside or the close button
	// shuts it, and focus goes back to the chip. A 26 px chip with a 44 px target. In the list the same words are a mark,
	// never a button (S18: a row is one link with no control inside it). On an account's returns the figure stands on its
	// own, so the button is an info icon beside it (MA-462), and how the figure came is the cell's own words.
	import { Dialog, Popover } from 'bits-ui';
	import { MediaQuery } from 'svelte/reactivity';
	import Info from '@lucide/svelte/icons/info';
	import X from '@lucide/svelte/icons/x';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { XirrChip } from '#lib/wealth/records.ts';
	import RecIcon from './RecIcon.svelte';
	import Tinted from './Tinted.svelte';
	import XirrWorking from './XirrWorking.svelte';

	let {
		chip,
		beside
	}: {
		chip: XirrChip;
		/** The figure an info icon stands beside, "9.4%", on an account's returns; without it, the chip in full. */
		beside?: string;
	} = $props();

	const shell = useShell();
	/** Under 600 px the working is a sheet from the bottom. */
	const phone = new MediaQuery('(max-width: 599px)', false);
	let open = $state(false);

	const cls = $derived(
		beside === undefined ? `mp-chip mchip ${chip.tone === 'pause' ? 'mp-pause' : 'mp-neutral'}` : 'xi'
	);
	const label = $derived(
		beside === undefined
			? `${chip.text}. How it is worked out`
			: /\d/.test(beside)
				? `How this XIRR of ${beside} is worked out`
				: 'Why this XIRR is not worked out'
	);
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
	{#if beside === undefined}<RecIcon name="info" small /><Tinted
			text={chip.text}
			rate={chip.tone !== 'pause'}
		/>{:else}<Info class="lc" aria-hidden="true" />{/if}
{/snippet}

{#if phone.current}
	<Dialog.Root bind:open>
		<Dialog.Trigger class={cls} aria-label={label} data-testid={TestIDs.xirrChip}>
			{@render face()}
		</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay class="mp-scrim vscrim" />
			<Dialog.Content
				class="mp mp-sheet vsheet xw-sheet"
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
		<Popover.Trigger class={cls} aria-label={label} data-testid={TestIDs.xirrChip}>
			{@render face()}
		</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				class="mp xw-pop"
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
