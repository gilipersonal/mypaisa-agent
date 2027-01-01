<script lang="ts" generics="P extends string">
	// The turning island's own box (MA-501, MA-505): it opens the engine for a subject, follows the theme (forced or the
	// system's, and changed by hand), Reduce Motion and its own size, and hands the page what it needs to turn it. The
	// picture is hidden from a screen reader; its label says what it is, and the ruler, the figure and the labels over it
	// (`children`) say everything in it. They live in the same box, so that a finger that starts on a label still turns it.
	import './through.css';
	import { untrack } from 'svelte';
	import { openThrough } from './open.ts';
	import type { ScenePropsOf, SubjectOf, ThroughOf } from './types.ts';

	let {
		subject,
		label,
		hidden,
		pad = {},
		lit = null,
		near = $bindable(null),
		onleave,
		arrive = false,
		onready,
		children
	}: ScenePropsOf<P> = $props();

	let host = $state<HTMLElement>();
	let through = $state.raw<ThroughOf<P> | null>(null);
	let arrived = false;
	/** One place alone: there is nothing to take hold of but the sun. */
	const one = $derived(subject.dial.last === 0 && !subject.dial.whole);

	function darkNow(node: HTMLElement): boolean {
		const forced = node.closest('.t-dark, .t-light');
		return forced ? forced.classList.contains('t-dark') : window.matchMedia('(prefers-color-scheme: dark)').matches;
	}
	function open(node: HTMLElement, what: SubjectOf<P>): () => void {
		const still = window.matchMedia('(prefers-reduced-motion: reduce)');
		// another subject in the same place (a record was changed) opens where the last one stood
		const place = through?.to;
		const made = openThrough(what, {
			host: node,
			night: darkNow(node),
			// read each time something moves, so a change of the setting is followed
			get calm() {
				return still.matches;
			},
			hidden,
			pad,
			...(place === undefined ? {} : { place })
		});
		const theme = (): void => {
			made.night(darkNow(node));
		};
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		scheme.addEventListener('change', theme);
		const classes = new MutationObserver(theme);
		classes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		through = made;
		onready(made);
		if (near !== null) void made.near(near, 0);
		made.light(lit);
		if (arrive && !arrived) void made.arrive();
		arrived = true;
		return () => {
			scheme.removeEventListener('change', theme);
			classes.disconnect();
			made.free();
			onready(null);
		};
	}

	$effect(() => {
		const [node, what] = [host, subject];
		if (!node) return;
		return untrack(() => open(node, what));
	});
	$effect(() => {
		through?.hide(hidden);
	});
	$effect(() => {
		through?.fit(pad, 300);
	});
	$effect(() => {
		through?.light(lit);
	});
	$effect(() => {
		void through?.near(near);
	});

	function leave(e: KeyboardEvent): void {
		if (e.key !== 'Escape' || e.defaultPrevented || near === null) return;
		e.preventDefault();
		near = null;
		onleave?.();
	}
</script>

<svelte:window onkeydown={leave} />

<div class="thr-scene" class:one role="group" aria-label={label} bind:this={host}>
	{@render children?.()}
</div>
