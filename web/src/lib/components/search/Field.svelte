<script lang="ts">
	// The search's field (MA-502): what is typed, what it is narrowed to while it is closed, and the way to clear it. The
	// keys that go about the answers are heard here, for the focus never leaves it.
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import type { Finder } from './finder.svelte.ts';
	import { FindIDs } from './ids.ts';
	import type { FindSource } from './types.ts';

	let {
		finder,
		source,
		list,
		open,
		aimed,
		hint,
		onkey,
		onpress,
		onclear,
		taken
	}: {
		finder: Finder;
		source: FindSource;
		/** The list of answers, and the one of them the keys are at. */
		list: string;
		open: boolean;
		aimed: string | undefined;
		hint: string;
		onkey: (e: KeyboardEvent) => void;
		/** It was pressed, or typed in while it was closed. */
		onpress: () => void;
		onclear: () => void;
		/** It is on the page, with its input. */
		taken?: (input: HTMLInputElement) => void;
	} = $props();

	let input = $state<HTMLInputElement>();
	export function focus(all = false): void {
		input?.focus({ preventScroll: true });
		if (all) input?.select();
	}
	export function blur(): void {
		input?.blur();
	}
	const marks = $derived(finder.named.map((m) => m.label).join(', '));
	const a = $derived(source.one.startsWith('a') ? 'an' : 'a');
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events (the whole capsule is the field's; its keys are the input's own) -->
<div
	class="fnd-field"
	class:has={finder.asks}
	onpointerdown={(e) => {
		if (e.target === input || (e.target instanceof Element && e.target.closest('button'))) return;
		e.preventDefault();
		focus();
	}}
	onclick={(e) => {
		if (!open && !(e.target instanceof Element && e.target.closest('button'))) onpress();
	}}
>
	<Search class="lc" aria-hidden="true" />
	{#if marks !== '' && !open}<span class="fnd-pill">{marks}</span>{/if}
	<input
		bind:this={input}
		class="fnd-in"
		type="text"
		role="combobox"
		aria-expanded={open}
		aria-controls={list}
		aria-autocomplete="list"
		aria-activedescendant={aimed}
		aria-label="Find {a} {source.one}"
		autocomplete="off"
		autocapitalize="off"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="search"
		data-testid={FindIDs.input}
		placeholder={marks === '' ? hint : open ? 'Narrow it' : ''}
		value={finder.text}
		oninput={(e) => {
			finder.type(e.currentTarget.value);
			if (!open) onpress();
		}}
		onkeydowncapture={onkey}
		{@attach (node: HTMLInputElement) => taken?.(node)}
	/>
	{#if finder.asks}
		<button type="button" class="fnd-wipe" aria-label="Clear the search" data-testid={FindIDs.clear} onclick={onclear}>
			<span><X class="lc" aria-hidden="true" /></span>
		</button>
	{:else if !open}<kbd class="fnd-key" aria-hidden="true">/</kbd>{/if}
</div>
