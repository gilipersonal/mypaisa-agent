<script lang="ts">
	// The answers (MA-502): the wall of types; one type large over its records; the best record large and the rest under
	// their kinds; or what to try instead. The answer is there in the same frame, and what was on the screen already goes to
	// its new place. The keyboard stays in the field, so a press and the mouse are heard here, on the list.
	import { onDestroy, tick, untrack, type Snippet } from 'svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Eye from '@lucide/svelte/icons/eye';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { resolve } from '$app/paths';
	import { calm } from '../sheets/hands.ts';
	import type { Finder } from './finder.svelte.ts';
	import { FindIDs } from './ids.ts';
	import { countOf, kindOf, type Group, type Option } from './lay.ts';
	import OptionView from './OptionView.svelte';
	import { ENOUGH, LOW, tooWide } from './room.ts';
	import type { Place } from './steps.ts';
	import type { FindSource } from './types.ts';

	let {
		finder,
		source,
		list,
		phone,
		roomy,
		tall = 0,
		onpick,
		onclear,
		onask,
		onshow
	}: {
		finder: Finder;
		source: FindSource;
		/** The id of the list, which its options' ids begin with. */
		list: string;
		phone: boolean;
		/** There is room for the answer beside its list. */
		roomy: boolean;
		/** As high as it may be, in px; a phone's sheet scrolls it. */
		tall?: number;
		onpick: (option: Option) => void;
		onclear: () => void;
		/** Gives the words to the chat; left out where there is none. */
		onask?: (() => void) | undefined;
		/** Shows what was found on the picture. */
		onshow?: ((ids: readonly string[]) => void) | undefined;
	} = $props();

	const answer = $derived(finder.answer);
	const layout = $derived(finder.layout);
	const at = $derived(new Map(layout.all.map((o, i) => [o.key, i])));
	const idOf = (o: Option) => `${list}-${String(at.get(o.key) ?? 0)}`;
	const listed = $derived(layout.groups.reduce((n, g) => n + g.options.length, 0));
	const low = $derived(!phone && tall < LOW);
	const beside = $derived(!phone && roomy && tall >= ENOUGH && layout.lead.length === 1 && listed > 5);
	const lead = $derived(
		layout.lead.length > 2
			? 'two three'
			: layout.lead.length > 1
				? 'two'
				: listed === 0
					? 'lone'
					: beside
						? 'beside'
						: 'over'
	);
	const late = $derived(answer.mode === 'wall' ? layout.groups[0] : undefined);
	const found = $derived.by(() => {
		const { mode, whole, rows, took } = answer;
		const many = mode === 'type' && whole ? countOf(whole, rows.length) : `${String(rows.length)} found`;
		return took === undefined ? many : `${many} for “${took}”`;
	});
	const fewer = $derived(answer.mode === 'found' && answer.rows.length < source.records.length);
	/** How many were found, over the list of them: beside one type alone it is said on that. What a slip was taken for is
	 * said over one answer too. */
	const counted = $derived(answer.took !== undefined || (listed > 0 && answer.mode === 'found'));

	let box = $state<HTMLElement>();
	let scroll = $state<HTMLElement>();
	let width = $state(0);
	/** The finer types in as few lines as they fit, each line as full as the next. */
	const across = $derived.by(() => {
		const all = layout.cells.length;
		const most = Math.max(4, Math.min(11, Math.floor(width / 86)));
		return Math.max(1, Math.ceil(all / Math.ceil(all / most)));
	});
	const pane = () => (phone ? box?.closest<HTMLElement>('.sht-body') : scroll);
	const nodes = () => [...(box?.querySelectorAll<HTMLElement>('[data-key]') ?? [])];

	/** Where every option is, for the arrows. */
	export function places(): Place[] {
		return nodes().map((n) => {
			const r = n.getBoundingClientRect();
			return { key: n.dataset.key ?? '', l: r.left, t: r.top, r: r.right, b: r.bottom };
		});
	}
	/** Brings the option the keys are at into sight. */
	export function reveal(): void {
		const p = pane();
		const on = nodes().find((n) => n.dataset.key === finder.aimed);
		if (!p || !on) return;
		const [v, r] = [p.getBoundingClientRect(), on.getBoundingClientRect()];
		// over a keyboard there may be room for the row alone
		const over = Math.max(0, Math.min(8, v.height - r.height));
		if (r.top < v.top + over) p.scrollTop += r.top - v.top - over;
		else if (r.bottom > v.bottom - 12) p.scrollTop += Math.min(r.bottom - v.bottom + 12, r.top - v.top - over);
	}

	/* ---------- a press, and the mouse ---------- */

	const optionAt = (e: Event) =>
		e.target instanceof Element ? e.target.closest<HTMLElement>('[data-key]')?.dataset.key : undefined;
	function listen(node: HTMLElement) {
		const stop = new AbortController();
		const on = { signal: stop.signal };
		let last: readonly [number, number] | undefined;
		node.addEventListener(
			'click',
			(e) => {
				const key = optionAt(e);
				const option = layout.all.find((o) => o.key === key);
				if (!option) return;
				finder.aim(option.key);
				onpick(option);
			},
			on
		);
		node.addEventListener(
			'pointerdown',
			(e) => {
				if (e.pointerType === 'mouse' && optionAt(e) !== undefined) e.preventDefault();
			},
			on
		);
		// only a mouse that moves: one that rests where an answer comes up does not take the place from the keys
		node.addEventListener(
			'pointermove',
			(e) => {
				if (e.pointerType !== 'mouse') return;
				const still = last && Math.abs(e.clientX - last[0]) + Math.abs(e.clientY - last[1]) < 2;
				last = [e.clientX, e.clientY];
				const key = optionAt(e);
				if (!still && key !== undefined) finder.aim(key);
			},
			on
		);
		return () => {
			stop.abort();
		};
	}

	/* ---------- what was on the screen goes to its new place ---------- */

	interface Was {
		box: DOMRect;
		pic: DOMRect | undefined;
	}
	const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
	const SPRING = 'cubic-bezier(0.34, 1.4, 0.64, 1)';
	let plays: Animation[] = [];
	function play(node: Element, from: Keyframe, ms: number, more: KeyframeAnimationOptions = {}) {
		const rest = { transform: 'none', ...('opacity' in from ? { opacity: 1 } : {}) };
		plays.push(node.animate([from, rest], { duration: ms, easing: EASE, fill: 'backwards', ...more }));
	}
	const picOf = (n: Element) => n.querySelector('.fnd-pic') ?? undefined;
	function where(): ReadonlyMap<string, Was> {
		const seen = pane()?.getBoundingClientRect();
		const all: [string, Was][] = [];
		if (!seen) return new Map();
		for (const n of nodes()) {
			const r = n.getBoundingClientRect();
			if (r.width > 0 && r.bottom > seen.top - 40 && r.top < seen.bottom + 40)
				all.push([n.dataset.key ?? '', { box: r, pic: picOf(n)?.getBoundingClientRect() }]);
		}
		return new Map(all);
	}
	/** A record comes out of its type's own picture, when the wall it was pressed on had one. */
	function origin(key: string, was: ReadonlyMap<string, Was>) {
		const r = answer.rows.find((f) => `R:${f.record.id}` === key)?.record;
		const cell = r && was.get(`S:${r.sub ?? ''}`)?.pic;
		const tile = r && was.get(`T:${r.type}`)?.pic;
		return cell ? { pic: cell, part: 1 } : tile ? { pic: tile, part: 0.4 } : undefined;
	}
	function flow(was: ReadonlyMap<string, Was>, wall: boolean) {
		let fresh = 0;
		for (const n of nodes()) {
			const key = n.dataset.key ?? '';
			const now = n.getBoundingClientRect();
			const before = was.get(key);
			if (before) {
				const [dx, dy] = [before.box.left - now.left, before.box.top - now.top];
				if (Math.abs(dx) + Math.abs(dy) > 0.5)
					play(n, { transform: `translate(${String(dx)}px,${String(dy)}px)` }, 260);
				continue;
			}
			const from = wall ? origin(key, was) : undefined;
			const pic = picOf(n);
			if (from && pic && fresh < 14) {
				const p = pic.getBoundingClientRect();
				const dx = from.pic.left + from.pic.width / 2 - p.left - p.width / 2;
				const dy = from.pic.top + from.pic.height / 2 - p.top - p.height / 2;
				const scale = Math.min(1.6, (from.pic.width * from.part) / Math.max(1, p.width));
				play(pic, { transform: `translate(${String(dx)}px,${String(dy)}px) scale(${String(scale)})` }, 320, {
					delay: Math.min(fresh, 8) * 12
				});
			} else if (fresh < 20) play(n, { transform: 'translateY(8px)', opacity: 0.35 }, 200);
			fresh++;
		}
	}
	/** The wall comes up tile after tile, once. */
	function rise() {
		const tiles = nodes().filter((n) => n.classList.contains('fnd-tile'));
		for (const [i, n] of tiles.entries()) {
			play(n, { transform: 'translateY(26px)', opacity: 0 }, 340, { delay: i * 26 });
			const pic = picOf(n);
			if (pic) play(pic, { transform: 'translateY(18px) scale(0.86)' }, 420, { delay: 40 + i * 30, easing: SPRING });
		}
		for (const [i, n] of nodes()
			.filter((n) => n.classList.contains('fnd-cell'))
			.entries()) {
			const pic = picOf(n);
			const from = { transform: 'translateY(16px) scale(0.7)', opacity: 0 };
			if (pic) play(pic, from, 360, { delay: 120 + i * 13, easing: SPRING });
		}
	}
	let was: { all: ReadonlyMap<string, Was>; wall: boolean } | undefined;
	let mode: string | undefined;
	/** Read by an effect, it runs for every answer. */
	const anew = () => layout;
	$effect.pre(() => {
		// what is on the screen now, before the next answer takes its place
		anew();
		untrack(() => {
			was = mode === undefined || calm() ? undefined : { all: where(), wall: mode === 'wall' };
		});
	});
	$effect(() => {
		anew();
		untrack(() => {
			for (const a of plays) a.cancel();
			plays = [];
			const first = mode === undefined;
			mode = answer.mode;
			fit();
			const p = pane();
			if (!first && p) p.scrollTop = 0;
			if (was) flow(was.all, was.wall && mode !== 'wall');
			else if (first && mode === 'wall' && !calm()) rise();
		});
	});
	onDestroy(() => {
		for (const a of plays) a.cancel();
	});

	/** On a wide page the tiles take the room that is over, up to their best height; in a low panel what is under them is
	 * seen to go on. */
	function fit() {
		if (phone || !box || !scroll || answer.mode !== 'wall') return;
		const least = low ? 150 : 184;
		box.style.setProperty('--tile', `${String(least)}px`);
		const tile = box.querySelector<HTMLElement>('.fnd-tile');
		const spare = tall - scroll.scrollHeight;
		const best = (tile?.offsetWidth ?? 184) + 76;
		box.style.setProperty('--tile', `${String(Math.round(Math.max(least, Math.min(260, best, least + spare))))}px`);
	}
	$effect(() => {
		// its own columns are on the page first
		if (tall > 0 && width > 0 && across > 0) void tick().then(fit);
	});

	/** The amounts that stand on the fields side by side: all of them in short, when one has no room to be whole. */
	let short = $state(false);
	function room() {
		// whole again first, for it is measured as it is drawn; both are done before the next frame
		short = false;
		void tick().then(() => {
			short = tooWide(
				[...(box?.querySelectorAll<HTMLElement>('.fnd-t') ?? [])].flatMap((card) => {
					const fig = card.querySelector('.fnd-fg');
					if (!fig) return [];
					const words = document.createRange();
					words.selectNodeContents(fig);
					// its own column may end before the card does
					const pad = parseFloat(getComputedStyle(card).paddingRight);
					const end = Math.min(card.getBoundingClientRect().right - pad, fig.getBoundingClientRect().right);
					return [{ fig: words.getBoundingClientRect().right, card: end }];
				})
			);
		});
	}
	$effect(() => {
		anew();
		if (width > 0) untrack(room);
	});
	$effect(() => {
		// the app's own font may land after the first are measured
		void document.fonts.ready.then(room);
	});

	/* ---------- said once the typing rests ---------- */

	let said = $state('');
	$effect(() => {
		const next = finder.said;
		const timer = setTimeout(() => {
			said = next;
		}, 500);
		return () => {
			clearTimeout(timer);
		};
	});
</script>

{#snippet one(o: Option)}
	<OptionView
		option={o}
		id={idOf(o)}
		on={o.key === finder.aimed}
		{phone}
		{short}
		shows={onshow !== undefined}
		words={answer.words}
		each={'record' in o ? (kindOf(finder.index, o.record)?.each ?? '') : ''}
		noun={[source.one, source.many]}
	/>
{/snippet}
{#snippet titled(g: Group, name: string)}
	<div class="fnd-g {name}" role="group" aria-label={g.title ?? g.label}>
		{#if g.title}
			<div class="fnd-gh" aria-hidden="true">
				<span>{g.title}</span>{#if g.aside}<span class="fnd-ga">{g.aside}</span>{/if}
			</div>
		{/if}
		<div class="fnd-gi" role="presentation">
			{#each g.options as o (o.key)}{@render one(o)}{/each}
		</div>
	</div>
{/snippet}

{#snippet wall()}
	<div class="fnd-tiles n{layout.tiles.length}" role="group" aria-label="Types">
		{#each layout.tiles as o (o.key)}{@render one(o)}{/each}
	</div>
	{#if layout.cells.length > 0}
		<div class="fnd-cells" role="group" aria-label="What it is" style:--n={across}>
			{#each layout.cells as o (o.key)}{@render one(o)}{/each}
		</div>
	{/if}
	{#if layout.ways.length > 0 || late}
		<div class="fnd-low" class:two={late !== undefined} role="presentation">
			<div class="fnd-ways" role="presentation">
				{#each layout.ways as g (g.id)}{@render titled(g, `fnd-ask w-${g.id}`)}{/each}
			</div>
			{#if late}{@render titled(late, 'fnd-late')}{/if}
		</div>
	{/if}
{/snippet}
{#snippet instead()}
	{#if answer.nothing?.close}
		{#each layout.instead as o (o.key)}{@render one(o)}{/each}
	{:else if finder.marks.length === 0}
		<div class="fnd-start" role="group" aria-label="Or start from a type">
			{#each layout.instead as o (o.key)}{@render one(o)}{/each}
		</div>
	{/if}
{/snippet}
{#snippet several()}
	<div class="fnd-lead {lead}" role="presentation" style:--pane={tall > 0 ? `${String(tall - 84)}px` : undefined}>
		{#each layout.lead as o (o.key)}{@render one(o)}{/each}
	</div>
	{#if listed > 0}
		<div class="fnd-list" role="presentation">
			{#each layout.groups as g (g.id)}{@render titled(g, g.title ? 'fnd-of' : '')}{/each}
		</div>
	{/if}
{/snippet}
<!-- it holds what can be chosen and nothing else: what is said of it, and every other button, stands beside it -->
{#snippet listbox(all: Snippet)}
	<div
		class="fnd-lb"
		class:keyed={finder.keyed}
		id={list}
		role="listbox"
		aria-label="Answers"
		tabindex="-1"
		bind:this={box}
		{@attach listen}
	>
		{@render all()}
	</div>
{/snippet}

<div
	class="fnd-scroll"
	class:is-wall={answer.mode === 'wall'}
	class:is-side={beside}
	class:is-tight={!phone && !roomy}
	class:is-low={low}
	bind:this={scroll}
>
	<!-- as wide as they are and of no height: an answer that is higher or lower does not have it measured again -->
	<div bind:clientWidth={width}></div>
	{#if answer.mode === 'wall'}
		{@render listbox(wall)}
	{:else if answer.mode === 'none'}
		<div class="fnd-none">
			<p class="fnd-n1">
				{finder.text.trim() === '' ? 'Nothing here is all of that.' : `Nothing here matches “${finder.text.trim()}”.`}
			</p>
			<p class="fnd-n2">{answer.nothing?.say}</p>
			{@render listbox(instead)}
			<div class="fnd-acts">
				{#if answer.nothing?.other}
					<a class="fnd-b main" href={resolve(answer.nothing.other.to)} data-testid={FindIDs.other}>
						{answer.nothing.other.go}<ArrowRight class="lc" aria-hidden="true" />
					</a>
				{/if}
				<button type="button" class="fnd-b" data-testid={FindIDs.none} onclick={onclear}>Clear</button>
				{#if onask}
					<button
						type="button"
						class="fnd-b"
						class:main={!answer.nothing?.other}
						data-testid={FindIDs.ask}
						onclick={onask}
					>
						<MessageCircle class="lc" aria-hidden="true" />Ask MyPaisa
					</button>
				{/if}
			</div>
		</div>
	{:else}
		<div class="fnd-res">
			{#if counted}
				<div class="fnd-found">
					<span>{found}</span>
					{#if onshow && fewer && listed > 0}
						<button
							type="button"
							class="fnd-see"
							data-testid={FindIDs.show}
							onclick={() => {
								onshow(answer.rows.map((f) => f.record.id));
							}}
						>
							<Eye class="lc" aria-hidden="true" />{phone ? 'On the picture' : 'See them on the picture'}
						</button>
					{/if}
				</div>
			{/if}
			{@render listbox(several)}
		</div>
	{/if}
	<p class="sr-only" role="status">{said}</p>
</div>
