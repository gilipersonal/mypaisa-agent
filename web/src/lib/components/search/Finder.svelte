<script lang="ts">
	// One place to look (MA-502, MA-501's option 2b): a field that finds an asset or a debt by its name, its type, who holds
	// it, whose it is, where, or the year it ends. Empty, it is the wall of types; each letter and each mark narrows it. On a
	// wide page a panel comes down under the field; on a phone a tall sheet comes up, with the field at its foot over the
	// keyboard. A record that is chosen opens its own page, and a type is brought to the front of the picture with its
	// records. It compares and counts, and adds no amounts up.
	import { flushSync, onMount, tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import type { KeyValue } from '#lib/chat/outbox.ts';
	import { shellIfAny } from '#lib/components/shell/actions.ts';
	import '#lib/styles/search.css';
	import { calm } from '../sheets/hands.ts';
	import Over from '../sheets/Over.svelte';
	import Answers from './Answers.svelte';
	import Field from './Field.svelte';
	import type { Finder } from './finder.svelte.ts';
	import { FindIDs } from './ids.ts';
	import { keepLate, lateOf } from './late.ts';
	import type { Option } from './lay.ts';
	import Narrow from './Narrow.svelte';
	import { keepsField, onceThere } from './press.ts';
	import { footOf, liftFor, LEAST, tallUnder } from './room.ts';
	import { isArrow, stepTo, type Place } from './steps.ts';
	import type { FindSource, FindType } from './types.ts';

	let {
		finder,
		source,
		phone,
		onrecord,
		ontype,
		onshow
	}: {
		/** What is asked, kept by the page: this is drawn in another place on a phone than on a wide page. */
		finder: Finder;
		source: FindSource;
		phone: boolean;
		/** Opens a record's own page. */
		onrecord: (id: string) => void;
		/** Shows a type on the picture, and these of its records. */
		ontype: (type: FindType, ids: readonly string[]) => void;
		/** Shows these alone there; left out where the picture cannot. */
		onshow?: ((ids: readonly string[]) => void) | undefined;
	} = $props();

	const uid = $props.id();
	const list = `${uid}-list`;
	const shell = shellIfAny();

	const open = $derived(finder.open);
	let home = $state<HTMLElement>();
	let field = $state<{ focus: (all?: boolean) => void; blur: () => void }>();
	let answers = $state<{ places: () => Place[]; reveal: () => void }>();
	let opener = $state<HTMLButtonElement>();
	let width = $state(0);
	let tall = $state(480);

	const at = $derived(finder.layout.all.findIndex((o) => o.key === finder.aimed));
	const aimed = $derived(open && at >= 0 ? `${list}-${String(at)}` : undefined);
	/** On the narrowest phone the longer words would be cut. */
	const hint = $derived(
		phone ? (width > 0 && width < 330 ? source.hints.small : source.hints.phone) : source.hints.wide
	);
	/** What the closed capsule of a phone says it was asked. */
	const asked = $derived([...finder.named.map((m) => m.label), finder.text].filter((t) => t !== '').join(' · '));

	function storage(): KeyValue | undefined {
		try {
			return window.localStorage;
		} catch {
			return undefined; // blocked: then nothing is looked at lately
		}
	}

	/* ---------- opening and closing ---------- */

	/** The panel fits what is there under the field, over the tab bar and a keyboard; where that is little, the page goes up
	 * first. */
	function measure() {
		const page = document.getElementById('main');
		if (!home || !page) return;
		const bar = document.querySelector('.mp-shell-tabs')?.getBoundingClientRect();
		const foot = footOf({
			height: window.innerHeight,
			view: window.visualViewport,
			tabs: bar?.height ? bar.top : undefined
		});
		const lift = liftFor(home.getBoundingClientRect(), page.getBoundingClientRect().top, foot);
		if (lift > 0) page.scrollTop += lift;
		tall = tallUnder(home.getBoundingClientRect().bottom, foot);
	}
	/** The room has changed: a keyboard came or went, or the window did. Where the keys stand stays in sight. */
	async function roomChanged() {
		if (!open || phone) return;
		measure();
		await tick();
		if (finder.keyed) answers?.reveal();
	}
	$effect(() => {
		const view = window.visualViewport;
		const changed = () => void roomChanged();
		view?.addEventListener('resize', changed);
		view?.addEventListener('scroll', changed);
		return () => {
			view?.removeEventListener('resize', changed);
			view?.removeEventListener('scroll', changed);
		};
	});
	function show(all = false) {
		if (open) return;
		finder.away = false;
		finder.lately = lateOf(storage(), source.page);
		if (phone) {
			// Safari gives the keyboard only to a field that is there, and focused, inside the press itself
			flushSync(() => {
				finder.open = true;
			});
			field?.focus(all && finder.text !== '');
			return;
		}
		const page = document.getElementById('main');
		if (page && page.scrollTop > 0) page.scrollTop = 0;
		measure();
		finder.open = true;
		field?.focus(all);
	}
	// a phone that was turned while something was asked is drawn as the other page: it is asked there still
	onMount(() => {
		if (!open) return;
		if (!phone) measure();
		void tick().then(() => field?.focus());
		// the page that is turned to takes its own size in the next frame
		requestAnimationFrame(() => requestAnimationFrame(() => void roomChanged()));
	});
	/** `back`: the keyboard stays with the search. */
	function hide(back = false) {
		if (!open) return;
		finder.open = false;
		if (!phone && back) field?.focus();
	}
	function clear() {
		finder.clear();
		if (phone && !open) opener?.focus({ preventScroll: true });
		else field?.focus();
	}

	/* ---------- the keys ---------- */

	const taken = (e: KeyboardEvent) => {
		e.preventDefault();
		e.stopPropagation();
	};
	async function step(e: KeyboardEvent) {
		if (!isArrow(e.key)) return;
		const wall = finder.answer.mode === 'wall';
		if (wall) finder.aim(stepTo(answers?.places() ?? [], finder.aimed, e.key), true);
		else finder.step(e.key === 'ArrowUp' ? -1 : 1);
		await tick();
		answers?.reveal();
	}
	function typed(e: KeyboardEvent) {
		if (e.isComposing) return;
		const { key } = e;
		const along = key === 'ArrowLeft' || key === 'ArrowRight';
		const walks = finder.answer.mode === 'wall' && open && finder.aimed !== null && finder.text === '';
		if (key === '/' && finder.text === '') {
			// the key that opens the search is not a word in it
			taken(e);
			show(true);
		} else if (key === 'Escape') {
			if (!finder.asks && !open) return;
			taken(e);
			if (finder.asks) finder.clear();
			else hide(true);
		} else if (key === 'ArrowDown' || key === 'ArrowUp' || (along && walks)) {
			taken(e);
			if (open) void step(e);
			else show();
		} else if (key === 'Enter') {
			taken(e);
			if (!open) show();
			else if (finder.option) pick(finder.option);
		} else if (key === 'Backspace' && finder.text === '' && finder.marks.length > 0 && !e.repeat) {
			taken(e);
			finder.dropLast();
		}
	}
	/** Escape from a chip or a button goes back to the field first. */
	function escaped(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		taken(e);
		if (finder.asks) clear();
		else hide(true);
	}
	/** `/` anywhere on the page, where nothing is being written and nothing is over it. */
	function called(e: KeyboardEvent) {
		if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || open) return;
		if (!home || home.getClientRects().length === 0 || document.querySelector('[role="dialog"]:not([inert])')) return;
		if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]')) return;
		e.preventDefault();
		show(true);
	}
	/** A press or a Tab out of it closes it, on a wide page. */
	function outside(e: PointerEvent) {
		if (open && !phone && e.target instanceof Node && !home?.contains(e.target)) hide();
	}
	function left(e: FocusEvent) {
		if (open && !phone && e.relatedTarget instanceof Node && !home?.contains(e.relatedTarget)) hide();
	}

	/** A press in the panel leaves the keyboard in the field. */
	function held(e: MouseEvent) {
		if (open && !phone) keepsField(e);
	}

	/* ---------- what is chosen ---------- */

	function pick(option: Option) {
		if (option.form === 'way') {
			finder.put({ f: option.facet, v: option.value });
			if (!phone) field?.focus();
		} else if ('record' in option) {
			const { id } = option.record;
			keepLate(storage(), source.page, id);
			finder.leave();
			onrecord(id);
		} else if (option.form === 'whole') {
			const ids = finder.answer.rows.map((f) => f.record.id);
			hide();
			field?.blur();
			ontype(option.type, ids);
		} else {
			finder.put({ f: option.type.of === undefined ? 'type' : 'sub', v: option.type.id });
			if (!phone) field?.focus();
		}
	}
	/** The sheet has gone: the keyboard goes back to where it was opened, or on with the record's page. */
	function gone() {
		if (!finder.away) opener?.focus({ preventScroll: true });
	}
	// on the way back from the record it opened, the keyboard is where it was: the shell sees to a field on the page, but a
	// phone's sheet stands outside that, and is there some frames after its page
	afterNavigate((nav) => {
		if (!finder.cameBack(nav.to?.params?.id) || !phone) return;
		onceThere(
			() => opener,
			(button) => {
				if (document.activeElement === document.body) button.focus({ preventScroll: true });
			}
		);
	});
	function ask() {
		const words = finder.text.trim();
		hide();
		shell?.compose(words, source.page === 'assets' ? 'Assets' : 'Debts');
	}

	/* ---------- how the panel comes and goes ---------- */

	const come = (_: Element, { out = false }: { out?: boolean } = {}) => ({
		duration: calm() ? 0 : out ? 220 : 200,
		css: (t: number, u: number) => `transform: translateY(${String(out ? u * 30 : u * -10)}px); opacity: ${String(t)}`
	});
	/** A finger that moves the answers puts the keyboard away. */
	const moved = () => {
		field?.blur();
	};
</script>

<svelte:window onkeydown={called} onpointerdowncapture={outside} onresize={() => void roomChanged()} />

{#snippet theField()}
	<Field
		bind:this={field}
		{finder}
		{source}
		{list}
		{open}
		{aimed}
		{hint}
		onkey={typed}
		onpress={() => {
			show();
		}}
		onclear={clear}
	/>
{/snippet}
{#snippet narrow()}
	<Narrow
		{finder}
		{source}
		{phone}
		onlost={() => {
			field?.focus();
		}}
	/>
{/snippet}
{#snippet found()}
	<Answers
		bind:this={answers}
		{finder}
		{source}
		{list}
		{phone}
		roomy={width >= 900}
		tall={phone ? 0 : tall}
		onpick={pick}
		onclear={clear}
		onask={shell ? ask : undefined}
		onshow={onshow &&
			((ids: readonly string[]) => {
				hide();
				field?.blur();
				onshow(ids);
			})}
	/>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape and the focus going, from anything in it) -->
<div
	class="fnd"
	class:low={phone}
	class:open
	role="search"
	bind:this={home}
	bind:clientWidth={width}
	onkeydown={escaped}
	onfocusout={left}
	onmousedown={held}
>
	{#if phone}
		<button
			type="button"
			class="fnd-open"
			class:has={finder.asks}
			aria-haspopup="dialog"
			data-testid={FindIDs.open}
			bind:this={opener}
			onclick={() => {
				show(true);
			}}
		>
			<Search class="lc" aria-hidden="true" /><span>{asked || hint}</span>
		</button>
		{#if finder.asks}
			<button type="button" class="fnd-wipe" aria-label="Clear the search" data-testid={FindIDs.clear} onclick={clear}>
				<span><X class="lc" aria-hidden="true" /></span>
			</button>
		{/if}
	{:else}
		{@render theField()}
		{#if open}
			<div
				class="fnd-panel fnd-place wide"
				class:bare={tall < LEAST}
				style:--tall="{tall}px"
				in:come
				out:come={{ out: true }}
			>
				{@render narrow()}
				{@render found()}
			</div>
		{/if}
	{/if}
</div>

{#if phone}
	<Over
		bind:open={
			() => open,
			(now: boolean) => {
				finder.open = now;
			}
		}
		title="Find {source.many}"
		tall
		class="fnd-sheet"
		back={gone}
	>
		<div class="fnd-place" role="presentation" ontouchmove={moved}>{@render found()}</div>
		{#snippet foot(shut: () => void)}
			<!-- svelte-ignore a11y_no_static_element_interactions (Escape, from anything in it) -->
			<div class="fnd-foot" onkeydown={escaped}>
				{@render narrow()}
				<div class="fnd-bar">
					{@render theField()}
					<button type="button" class="fnd-cancel" data-testid={FindIDs.cancel} onclick={shut}>Cancel</button>
				</div>
			</div>
		{/snippet}
	</Over>
{/if}
