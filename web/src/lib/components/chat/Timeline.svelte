<script lang="ts">
	// The conversation, newest at the bottom (MA-199, MA-229): rows are drawn through TanStack Virtual, so a long history
	// costs only what is on screen, and each row is measured as it grows while a reply streams. A short conversation sits
	// at the bottom of the column, as the boards draw it. The view follows new words while the member is at the bottom,
	// and leaves them where they are once they have scrolled up to read. MA-390 1c (t5): each time the conversation comes
	// into view (the sheet opened, the Chat tab shown), the rows on screen rise in from the bottom, newest first; a row
	// mounted later, by scrolling back, does not.
	import {
		Virtualizer,
		elementScroll,
		measureElement,
		observeElementOffset,
		observeElementRect
	} from '@tanstack/virtual-core';
	import { onMount, untrack } from 'svelte';
	import { rowsOf, type Row } from '#lib/chat/days.ts';
	import type { ChatMessage } from '#lib/chat/timeline.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import Message from './Message.svelte';

	let {
		messages,
		onChoose,
		onTap,
		onRetry
	}: {
		messages: readonly ChatMessage[];
		onChoose: (messageId: string, chipId: string) => void;
		onTap: (cardId: string, action: CardAction) => void;
		/** MA-37: Try again under a file not sent. */
		onRetry?: (messageId: string) => void;
	} = $props();

	const rows: Row[] = $derived(rowsOf(messages, new Date()));
	let scroller: HTMLDivElement | undefined = $state();
	let tick = $state(0);
	let follow = true;

	const virtualizer = new Virtualizer<HTMLDivElement, HTMLDivElement>({
		count: 0,
		getScrollElement: () => scroller ?? null,
		estimateSize: () => 64,
		overscan: 8,
		scrollToFn: elementScroll,
		observeElementRect,
		observeElementOffset,
		measureElement,
		onChange: () => untrack(() => (tick += 1))
	});

	// Only `rows` is tracked here: the virtualizer's own updates bump `tick` and must not re-run this.
	$effect(() => {
		const list = rows;
		untrack(() => {
			virtualizer.setOptions({
				...virtualizer.options,
				count: list.length,
				getItemKey: (i) => list[i]?.key ?? i
			});
			virtualizer._willUpdate();
			tick += 1;
		});
	});

	onMount(() => virtualizer._didMount());

	/** How long the rise lasts: eight rows 45 ms apart, then the rise itself, and a little to spare. */
	const RISE_MS = 900;
	let rising = $state(false);
	onMount(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const rise = () => {
			rising = true;
			clearTimeout(timer);
			timer = setTimeout(() => (rising = false), RISE_MS);
		};
		if (typeof IntersectionObserver === 'undefined' || !scroller) {
			rise();
			return () => {
				clearTimeout(timer);
			};
		}
		let seen = false;
		const watch = new IntersectionObserver((entries) => {
			const now = entries.some((e) => e.isIntersecting);
			if (now && !seen) rise();
			seen = now;
		});
		watch.observe(scroller);
		return () => {
			watch.disconnect();
			clearTimeout(timer);
		};
	});

	const view = $derived.by(() => {
		const _tick = tick; // the virtualizer's own state is not reactive: this re-reads it on each change
		const total = virtualizer.getTotalSize();
		const height = virtualizer.scrollRect?.height ?? 0;
		return { items: virtualizer.getVirtualItems(), total, offset: Math.max(0, height - total) };
	});

	// Keep the newest row in view while following.
	$effect(() => {
		const _total = view.total;
		if (follow && scroller) scroller.scrollTop = scroller.scrollHeight;
	});

	function onscroll() {
		if (!scroller) return;
		follow = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48;
	}

	function measure(node: HTMLDivElement) {
		virtualizer.measureElement(node);
	}
</script>

<div bind:this={scroller} class="msgs" role="log" aria-label="Conversation" aria-live="off" {onscroll}>
	<div class="msgs-in" style:height="{Math.max(view.total, view.total + view.offset)}px">
		{#each view.items as item (item.key)}
			{@const row = rows[item.index]}
			{#if row}
				<div
					class="msgs-row"
					class:ch-rise={rising}
					style:--r={rows.length - 1 - item.index}
					data-index={item.index}
					use:measure
					style:transform="translateY({item.start + view.offset}px)"
				>
					{#if row.kind === 'day'}
						<div class="daysep">{row.label}</div>
					{:else}
						<Message
							message={row.message}
							onChoose={(chip: string) => {
								onChoose(row.message.id, chip);
							}}
							{onTap}
							{onRetry}
						/>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
</div>
