<script lang="ts">
	// The sheet that comes over the page (MA-497, 3a): what a press asks for more of. On a phone it rises from the bottom,
	// over the sheet that stands, which steps back a little; on a wide page it is a window in the middle, or a panel at the
	// right. The manners are the app's other pop-ups' (lists/Popup.svelte, records/picture/Pop.svelte): Escape, the close
	// button, a press outside and a pull down close it, and the focus goes back to what opened it. A second one takes the
	// first one's place; there is never a third (stack.ts). Its content must stay until `onclose`, or it leaves empty.
	import { Dialog } from 'bits-ui';
	import { untrack, type Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { holdLists } from '#lib/components/lists/in-sheet.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/sheets.css';
	import { CARD_FROM, clamp, nearest, overSize, thrown, TOP_GAP, type Height } from './drag.ts';
	import { calm, frames, listen } from './hands.ts';
	import Heights from './Heights.svelte';
	import { Mover } from './mover.ts';
	import { sheets, type Up } from './stack.ts';

	let {
		open = $bindable(false),
		title,
		sub,
		tone,
		side = false,
		tall = false,
		class: extra = '',
		testid = TestIDs.sheetOver,
		back,
		onclose,
		children,
		foot
	}: {
		open?: boolean;
		title: string;
		sub?: string | undefined;
		/** A kind's own colour for its head: "c1" to "c5", or "stone". */
		tone?: string | undefined;
		/** On a wide page, a panel at the right rather than a window. */
		side?: boolean;
		/** On a phone, as high as the screen from the first moment, and its foot over the keyboard: a search (MA-502). */
		tall?: boolean;
		class?: string;
		testid?: string;
		/** Gives the focus back to what opened it, where that is not what had it: Safari gives a pressed button none. */
		back?: (() => void) | undefined;
		/** It has gone from the page. */
		onclose?: (() => void) | undefined;
		children: Snippet<[() => void]>;
		/** What to do with it, always in sight at its foot. */
		foot?: Snippet<[() => void]> | undefined;
	} = $props();

	holdLists();

	const page = new PageWidth();
	const wide = $derived(page.width >= CARD_FROM);

	let layer = $state<HTMLElement | null>(null);
	let scrim = $state<HTMLElement>();
	let box = $state<HTMLElement>();
	let grip = $state<HTMLElement>();
	let first = $state<HTMLElement>();
	let content = $state<HTMLElement>();
	let flow = $state<HTMLElement>();
	let deeds = $state<HTMLElement>();

	/** The heights it has on a phone: one when all it holds is in sight, two when it has to be pulled up. */
	let heights = $state.raw<readonly Height[]>(['half']);
	let at = $state<Height>('half');

	let live = $state.raw<{ rise: () => void; leave: () => void }>();
	let opener: HTMLElement | null = null;
	let yielded = $state(false);
	/** The speed it was thrown away with. */
	let away = 0;

	const shut = () => {
		open = false;
	};

	$effect(() => page.follow(document.getElementById('main')));

	// what had the focus, before the sheet is drawn and takes it
	$effect.pre(() => {
		if (!open) return;
		yielded = false;
		away = 0;
		const had = document.activeElement;
		opener = had instanceof HTMLElement && had !== document.body ? had : null;
	});

	$effect(() => {
		const node = layer;
		if (!node) return;
		const me: Up = {
			node,
			opener,
			yield: () => {
				yielded = true;
				open = false;
			}
		};
		let over: ReturnType<typeof slide> | undefined;
		if (!wide && scrim && box && grip && first && content && flow) {
			const parts = { layer: node, scrim, box, grip, first, content, flow };
			over = untrack(() => slide(parts, me));
		}
		live = {
			rise: () => {
				const swapped = sheets.rise(me);
				opener = me.opener;
				over?.rise(swapped);
			},
			leave: () => {
				if (!yielded) over?.leave();
			}
		};
		return () => {
			live = undefined;
			over?.free();
			sheets.fall(me);
		};
	});

	$effect(() => {
		if (!live) return;
		if (open) untrack(live.rise);
		else untrack(live.leave);
	});

	// told once it has left the page, not while it still goes
	let was = false;
	$effect(() => {
		const here = layer !== null;
		untrack(() => {
			if (was && !here) onclose?.();
			was = here;
		});
	});

	interface Parts {
		layer: HTMLElement;
		scrim: HTMLElement;
		box: HTMLElement;
		grip: HTMLElement;
		first: HTMLElement;
		content: HTMLElement;
		flow: HTMLElement;
	}

	/** The one from the bottom: its heights, and the hand on it. */
	let pick: (to: Height) => void = () => undefined;
	function slide({ layer, scrim, box, grip, first, content, flow }: Parts, me: Up) {
		let sizes = { tall: 0, stops: [0] };
		let leaving = false;

		const draw = (y: number) => {
			const low = sizes.stops[0] ?? 0;
			const out = clamp(0, (sizes.tall - y) / Math.max(1, sizes.tall - low), 1);
			box.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
			box.toggleAttribute('data-full', y < 0.6);
			scrim.style.opacity = out.toFixed(3);
			sheets.back(me, out);
			// what to do with it stays in sight whatever its height
			if (deeds) deeds.style.transform = `translateY(${(-clamp(0, y, low)).toFixed(2)}px)`;
		};
		const stop = () => sizes.stops[Math.max(0, heights.indexOf(at))] ?? 0;
		const go = (to: Height | undefined, speed = 0) => {
			if (!to || leaving) return;
			at = to;
			if (heights.indexOf(to) < heights.length - 1) content.scrollTop = 0;
			mover.settle(stop(), speed);
		};
		const step = (by: 1 | -1) => {
			go(heights[heights.indexOf(at) + by]);
		};

		const mover = new Mover({
			scroller: content,
			clock: frames,
			calm,
			loose: true,
			floor: () => sizes.stops[0] ?? 0,
			put: draw,
			letGo: (speed) => {
				const low = sizes.stops[0] ?? 0;
				if (thrown(mover.y, speed) > low + (sizes.tall - low) * 0.42) {
					away = speed;
					shut();
				} else go(heights[nearest(sizes.stops, mover.y, speed)], speed);
			},
			held: (on) => {
				box.toggleAttribute('data-held', on);
			},
			step
		});

		const size = () => {
			const room = layer.clientHeight;
			if (!room || leaving) return;
			const before = sizes.tall;
			const gap = TOP_GAP + parseFloat(getComputedStyle(layer).paddingTop);
			const needs = first.offsetTop + first.offsetHeight + flow.offsetHeight + (deeds?.offsetHeight ?? 0);
			sizes = tall ? { tall: Math.max(0, room - gap), stops: [0] } : overSize({ room, gap, needs });
			box.style.top = `${String(room - sizes.tall)}px`;
			box.style.height = `${String(sizes.tall)}px`;
			heights = sizes.stops.length > 1 ? ['half', 'full'] : ['half'];
			if (!heights.includes(at)) at = 'half';
			if (!before) return;
			if (before !== sizes.tall) mover.put(mover.y + sizes.tall - before);
			if (!mover.holding) mover.settle(stop());
		};

		const top = () => heights.at(-1);
		const tapped = () => {
			if (heights.length < 2) shut();
			else go(at === 'half' ? 'full' : 'half');
		};
		grip.addEventListener('click', tapped);
		const focused = (e: FocusEvent) => {
			if (e.target === content || !(e.target instanceof Element) || mover.holding) return;
			const low = e.target.getBoundingClientRect().bottom > layer.getBoundingClientRect().bottom - 40;
			if (at !== top() && (low || e.target.matches('input,textarea'))) go(top());
		};
		content.addEventListener('focusin', focused);
		const scrolled = () => {
			if (at !== top() && !mover.holding && content.scrollTop > 40) go(top());
		};
		content.addEventListener('scroll', scrolled, { passive: true });

		const letGo = listen(box, { head: [first, grip], body: content }, mover);
		const seen = new ResizeObserver(size);
		for (const part of [layer, first, flow]) seen.observe(part);
		// how much of the page the keyboard covers, for what stands at its foot; under 80 px it is a browser's own bar
		const keys = () => {
			const view = window.visualViewport;
			const under = view ? Math.round(window.innerHeight - view.height - view.offsetTop) : 0;
			box.style.setProperty('--keys', `${String(under < 80 ? 0 : under)}px`);
		};
		const view = tall ? window.visualViewport : null;
		view?.addEventListener('resize', keys);
		view?.addEventListener('scroll', keys);
		pick = go;

		return {
			rise(swapped: boolean) {
				leaving = false;
				const again = sizes.tall > 0;
				size();
				if (!again) {
					at = 'half';
					mover.put(swapped ? stop() : sizes.tall + 20);
					if (swapped && !calm()) first.parentElement?.animate([{ opacity: 0.4 }, { opacity: 1 }], 220);
				}
				mover.settle(stop());
			},
			/** On with the finger's own speed, and out of sight before the page takes it away. */
			leave() {
				leaving = true;
				mover.settle(sizes.tall + 90, Math.max(0.8, away));
			},
			free() {
				mover.halt();
				letGo();
				seen.disconnect();
				view?.removeEventListener('resize', keys);
				view?.removeEventListener('scroll', keys);
				grip.removeEventListener('click', tapped);
				content.removeEventListener('focusin', focused);
				content.removeEventListener('scroll', scrolled);
				box.style.cssText = scrim.style.cssText = '';
				if (deeds) deeds.style.cssText = '';
				box.removeAttribute('data-full');
				box.removeAttribute('data-held');
			}
		};
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Content
			bind:ref={layer}
			aria-describedby={sub ? undefined : null}
			onOpenAutoFocus={(e: Event) => {
				// the sheet itself, so its title is read and nothing in it is ringed before a key is pressed
				e.preventDefault();
				// a search took the keyboard as it opened, and keeps it
				if (layer?.contains(document.activeElement)) return;
				layer?.focus({ preventScroll: true });
			}}
			onCloseAutoFocus={(e: Event) => {
				e.preventDefault();
				if (yielded) return;
				if (back) back();
				else if (opener?.isConnected) opener.focus({ preventScroll: true });
			}}
		>
			{#snippet child({ props })}
				<div {...props} class="mp sht-lay sht-over" class:sht-wide={wide} class:sht-gone={yielded}>
					<div bind:this={scrim} class="sht-scrim" aria-hidden="true" onclick={shut}></div>
					<div
						bind:this={box}
						class="sht sht-up {wide ? (side ? 'sht-side' : 'sht-win') : ''} {extra}"
						data-tone={tone}
						data-testid={testid}
					>
						{#if !wide}
							<div bind:this={grip} class="sht-grip" aria-hidden="true" data-testid={TestIDs.sheetGrip}><i></i></div>
							{#if heights.length > 1}
								<Heights
									{heights}
									{at}
									onpick={(to: Height) => {
										pick(to);
									}}
								/>
							{/if}
						{/if}
						<div bind:this={first} class="sht-in">
							<div class="sht-tx">
								<Dialog.Title level={2} class="sht-title">{title}</Dialog.Title>
								{#if sub}<Dialog.Description class="sht-sub">{sub}</Dialog.Description>{/if}
							</div>
							<Dialog.Close class="sht-x" aria-label="Close" data-testid={TestIDs.sheetClose}>
								<span><X size={18} strokeWidth={2.6} aria-hidden="true" /></span>
							</Dialog.Close>
						</div>
						<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard must reach it) -->
						<div bind:this={content} class="sht-body" role="group" tabindex="0">
							<div bind:this={flow} class="sht-flow">{@render children(shut)}</div>
						</div>
						{#if foot}<div bind:this={deeds} class="sht-foot">{@render foot(shut)}</div>{/if}
					</div>
				</div>
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
