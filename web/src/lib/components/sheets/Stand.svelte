<script lang="ts">
	// The sheet that stands at the bottom of a phone's page (MA-497, 3a), as in Apple's Maps: the picture is behind it, its
	// first line says what is in front, and the rest comes up with a pull. It stands in the shell, just under the tab bar,
	// not in the page's scroll. On a wide page the same content is a card where it is written, with no grabber.
	import { untrack, type Snippet } from 'svelte';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/sheets.css';
	import { CARD_FROM, clamp, nearest, rubber, standSize, TOP_GAP, type Height, type StandSize } from './drag.ts';
	import { calm, frames, listen } from './hands.ts';
	import Heights from './Heights.svelte';
	import { Mover } from './mover.ts';
	import { sheets } from './stack.ts';

	let {
		height = $bindable('low'),
		heights = ['low', 'half', 'full'],
		half,
		label,
		tone,
		class: extra = '',
		head,
		body,
		onheight,
		onmove,
		onswipe
	}: {
		height?: Height;
		/** From the lowest up. The last is where its content scrolls. */
		heights?: readonly Height[];
		/** How much of the screen half is; 0.5 when left out. */
		half?: number;
		/** What a screen reader calls it. */
		label: string;
		/** A kind's own colour for its head: "c1" to "c5", or "stone". */
		tone?: string | undefined;
		class?: string;
		head: Snippet;
		body: Snippet;
		/** How much of the foot of the screen it covers, in px, tab bar included, as it sets off for a height; 0 for a card. */
		onheight?: (px: number) => void;
		/** The same on every frame it moves, for a picture that follows it. */
		onmove?: (px: number) => void;
		/** Its first line was swept: 1 to the next, -1 to the one before. */
		onswipe?: (to: 1 | -1) => void;
	} = $props();

	const page = new PageWidth();
	const wide = $derived(page.width >= CARD_FROM);

	let root = $state<HTMLElement>();
	let layer = $state<HTMLElement>();
	let veil = $state<HTMLElement>();
	let box = $state<HTMLElement>();
	let grip = $state<HTMLElement>();
	let first = $state<HTMLElement>();
	let content = $state<HTMLElement>();

	/** While it is a phone's sheet: what settles it at `height`, and what measures it again. */
	let live: { rest: (speed?: number) => void; size: () => void } | undefined;
	/** The height it last set off for. */
	let stood: Height | undefined;
	/** Which heights it has: when they change, it is measured again. */
	const shape = $derived(`${heights.join()} ${String(half)}`);
	let measured = '';

	const index = (h: Height) => Math.max(0, heights.indexOf(h));

	function go(to: Height | undefined, speed = 0) {
		if (!to) return;
		height = to;
		live?.rest(speed);
	}
	const step = (by: 1 | -1) => {
		go(heights[index(height) + by]);
	};
	/** A tap on the grabber goes round the heights, as the system's does. */
	const tap = () => {
		go(heights[(index(height) + 1) % heights.length]);
	};

	$effect(() => page.follow(document.getElementById('main')));

	$effect(() => {
		if (wide) {
			untrack(() => onheight?.(0));
			return;
		}
		if (!root || !layer || !veil || !box || !grip || !first || !content) return;
		const parts = { root, layer, veil, box, grip, first, content };
		return untrack(() => stand(parts));
	});

	// the page sends it to a height, or changes which it has
	$effect(() => {
		const to = height;
		const measure = shape !== measured && to === stood;
		measured = shape;
		untrack(() => {
			if (measure) live?.size();
			else if (to !== stood) live?.rest();
		});
	});

	interface Parts {
		root: HTMLElement;
		layer: HTMLElement;
		veil: HTMLElement;
		box: HTMLElement;
		grip: HTMLElement;
		first: HTMLElement;
		content: HTMLElement;
	}

	/** Puts it in the shell and gives it to the hand; returns the way back into the page. */
	function stand({ root, layer, veil, box, grip, first, content }: Parts): () => void {
		const main = document.getElementById('main');
		const shell = document.querySelector('.mp-shell') ?? document.body;
		const bar = shell.querySelector<HTMLElement>(':scope > .mp-tabbar');
		// before the tab bar, so the Tab key meets it after the page and before the tabs
		shell.insertBefore(layer, bar);

		let sizes: StandSize = { tall: 0, stops: [], low: 0 };
		let told = -1;
		let back = 0;
		let rising: ReturnType<typeof setTimeout> | undefined;
		/** Until when the content's scroll is this sheet's own doing. */
		let own = 0;

		const stop = () => sizes.stops[index(height)] ?? 0;

		const draw = (y: number) => {
			const shows = sizes.tall - y;
			box.style.transform = `translate3d(0,${(y + back * 10).toFixed(2)}px,0) scale(${(1 - 0.05 * back).toFixed(4)})`;
			box.toggleAttribute('data-full', y < 0.6);
			// the page behind darkens only on the way from half to full
			const from = sizes.tall - (sizes.stops[heights.indexOf('half')] ?? sizes.stops[0] ?? 0);
			const full = heights.includes('full') ? clamp(0, (shows - from) / Math.max(1, sizes.tall - from), 1) : 0;
			veil.style.opacity = full.toFixed(3);
			// low, only the first line is there; what is under it comes in with the pull
			content.style.opacity = heights[0] === 'low' ? clamp(0, (shows - sizes.low - 4) / 86, 1).toFixed(3) : '1';
			onmove?.(shows);
		};

		const tell = () => {
			const px = Math.round(sizes.tall - stop());
			main?.style.setProperty('--sht-cover', `${String(px)}px`);
			if (px !== told) onheight?.((told = px));
		};

		const inner = {
			move(dx: number) {
				first.style.transform = `translateX(${(Math.sign(dx) * rubber(Math.abs(dx), 90)).toFixed(2)}px)`;
				first.style.opacity = Math.max(0.35, 1 - Math.abs(dx) / 260).toFixed(3);
			},
			/** What is in front changes, and the new first line comes in from its side; or it goes back. */
			done(by: 1 | -1 | 0) {
				const was = { transform: first.style.transform || 'none', opacity: first.style.opacity || '1' };
				first.style.transform = first.style.opacity = '';
				if (by) onswipe?.(by);
				if (calm()) return;
				const start = by ? { transform: `translateX(${String(by * 34)}px)`, opacity: '0' } : was;
				first.animate([start, { transform: 'none', opacity: '1' }], {
					duration: 340,
					easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
				});
			}
		};

		const mover = new Mover({
			scroller: content,
			clock: frames,
			calm,
			floor: () => Math.max(0, ...sizes.stops),
			put: draw,
			letGo: (speed) => {
				go(heights[nearest(sizes.stops, mover.y, speed)], speed);
			},
			held: (on) => {
				box.toggleAttribute('data-held', on);
			},
			step,
			get sweep() {
				return onswipe ? inner : undefined;
			}
		});

		const rest = (speed = 0) => {
			clearTimeout(rising);
			stood = height;
			if (index(height) < heights.length - 1 && content.scrollTop > 0) {
				own = performance.now() + 900;
				content.scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
			}
			tell();
			mover.settle(stop(), speed);
		};

		/** Its heights, from the screen, the tab bar and what the first line needs now. */
		const size = () => {
			const room = layer.clientHeight;
			if (!room) return;
			const foot = bar?.offsetHeight
				? Math.max(0, Math.round(layer.getBoundingClientRect().bottom - bar.getBoundingClientRect().top))
				: 0;
			const was = sizes;
			const line = first.offsetTop + first.offsetHeight;
			sizes = standSize({
				room,
				gap: TOP_GAP + parseFloat(getComputedStyle(layer).paddingTop),
				foot,
				head: line,
				heights,
				...(half === undefined ? {} : { half })
			});
			box.style.top = `${String(room - sizes.tall)}px`;
			box.style.height = `${String(sizes.tall)}px`;
			box.style.setProperty('--head', `${String(line)}px`);
			box.style.setProperty('--clear', `${String(foot)}px`);
			main?.style.setProperty('--sht-low', `${String(Math.round(sizes.low))}px`);
			if (was.tall === 0) {
				// it comes up from behind the tab bar, once, a breath after the page
				tell();
				stood = height;
				if (calm()) mover.put(stop());
				else {
					mover.put(sizes.tall - foot);
					rising = setTimeout(() => {
						if (!mover.holding) mover.settle(stop());
					}, 140);
				}
			} else if (was.tall !== sizes.tall || was.low !== sizes.low || was.stops.join() !== sizes.stops.join()) {
				tell();
				// the box itself changed, so it is kept where it was seen before it settles
				if (was.tall !== sizes.tall) mover.put(mover.y + sizes.tall - was.tall);
				if (!mover.holding) mover.settle(stop());
			}
		};

		const letGo = listen(box, { head: [first, grip], body: content }, mover);
		const seen = new ResizeObserver(() => {
			// a page kept behind a record's own is hidden, and its sheet with it (MA-473)
			layer.hidden = root.getClientRects().length === 0 || root.offsetWidth === 0;
			size();
		});
		for (const part of [root, layer, first]) seen.observe(part);
		if (bar) seen.observe(bar);

		// under the chat's sheet it is out of reach, as the page is
		const shut = new MutationObserver(() => {
			layer.inert = main?.inert ?? false;
		});
		if (main) shut.observe(main, { attributeFilter: ['inert'] });
		layer.inert = main?.inert ?? false;

		const focused = (e: FocusEvent) => {
			const to = e.target as HTMLElement;
			if (mover.holding) return;
			if (content.contains(to)) {
				// what takes the keyboard's place in it is brought up into sight
				if (index(height) === heights.length - 1) return;
				const under = layer.getBoundingClientRect().bottom - parseFloat(box.style.getPropertyValue('--clear'));
				if (to.getBoundingClientRect().bottom > under + 2) go(heights.at(-1));
			} else if (height === 'full' && main?.contains(to) && to.matches(':focus-visible')) {
				// and what takes it on the page behind is never left covered
				go(heights[0]);
			}
		};
		document.addEventListener('focusin', focused);

		const scrolled = () => {
			// a screen reader or the browser's own search went to something further down
			if (performance.now() < own || mover.holding || content.scrollTop <= 40) return;
			if (index(height) < heights.length - 1) go(heights.at(-1));
		};
		content.addEventListener('scroll', scrolled, { passive: true });

		const forward = sheets.stand((by) => {
			back = calm() ? 0 : by;
			draw(mover.y);
		});

		live = { rest, size };
		size();

		return () => {
			live = undefined;
			clearTimeout(rising);
			mover.halt();
			letGo();
			forward();
			seen.disconnect();
			shut.disconnect();
			document.removeEventListener('focusin', focused);
			content.removeEventListener('scroll', scrolled);
			main?.style.removeProperty('--sht-cover');
			main?.style.removeProperty('--sht-low');
			box.style.cssText = content.style.cssText = first.style.cssText = '';
			box.removeAttribute('data-full');
			box.removeAttribute('data-held');
			layer.hidden = layer.inert = false;
			root.append(layer);
		};
	}

	/** Escape puts it low, from anywhere in it; the keyboard's place goes with it, never left on what is now covered. */
	function key(e: KeyboardEvent) {
		if (wide || e.key !== 'Escape' || e.defaultPrevented || height === heights[0]) return;
		e.stopPropagation();
		go(heights[0]);
		if (content?.contains(document.activeElement))
			box?.querySelector<HTMLElement>('[role="radio"]')?.focus({ preventScroll: true });
	}

	/** Low, the whole first line opens it; what is pressable in it keeps its own press. */
	function open(e: MouseEvent) {
		if (wide || height !== heights[0]) return;
		if (e.target instanceof Element && e.target.closest('a,button,input,select,[role="button"]')) return;
		tap();
	}
</script>

<div bind:this={root} class="sht-root" class:sht-away={!wide}>
	<div bind:this={layer} class={wide ? 'sht-inflow' : 'mp sht-lay sht-stand'}>
		<!-- The page behind it at full height: a press there brings it down one. For the pointer; the keyboard has Escape. -->
		<div
			bind:this={veil}
			class="sht-veil"
			class:on={height === 'full'}
			aria-hidden="true"
			onclick={() => {
				step(-1);
			}}
		></div>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape, from anything in it) -->
		<section
			bind:this={box}
			class="sht {wide ? 'sht-card' : ''} {extra}"
			aria-label={label}
			data-tone={tone}
			data-at={wide ? undefined : height}
			data-testid={TestIDs.sheetStand}
			onkeydown={key}
		>
			{#if !wide}
				<!-- For a finger and the mouse; the buttons after it are the keyboard's. -->
				<div bind:this={grip} class="sht-grip" role="presentation" data-testid={TestIDs.sheetGrip} onclick={tap}>
					<i></i>
				</div>
				<Heights {heights} at={height} onpick={go} />
			{/if}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the same) -->
			<div bind:this={first} class="sht-in" onclick={open}>
				<div class="sht-head">{@render head()}</div>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (a phone's scrolls, so the keyboard must reach it; a card's does not) -->
			<div bind:this={content} class="sht-body" role="group" tabindex={wide ? undefined : 0}>
				{@render body()}
			</div>
		</section>
	</div>
</div>
