<script lang="ts">
	// The Record filter's list (MA-184, board 2): first what changed in the range, with its count, then every record and
	// file the member may see, with a search. Used in the Record menu from 600 px and in the Filters sheet under it.
	// The arrows move between the choices; Return or a click chooses. The list is bounded, never a box that scrolls on
	// its own (MA-381, option a): eight choices, then one line saying how many more, which the search finds.
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import type { FilterMenus } from '#lib/api/audit.ts';
	import { OPEN_ROWS, capped } from './fold.ts';

	let {
		menus,
		value,
		sheet = false,
		onChoose
	}: {
		menus: FilterMenus;
		value: string | null;
		sheet?: boolean;
		onChoose: (record: string | null) => void;
	} = $props();

	let find = $state('');
	let whole = $state(false);
	let list: HTMLElement | undefined = $state();

	const found = $derived.by(() => {
		const q = find.trim().toLowerCase();
		if (!q) return null;
		return menus.everything.filter((c) => c.label.toLowerCase().includes(q));
	});
	const listed = $derived(found ?? (whole ? menus.everything : menus.records));
	const shown = $derived(capped(listed, OPEN_ROWS, false));

	function rove(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		const items = [...(list?.querySelectorAll<HTMLElement>('[data-choice]') ?? [])];
		const at = items.indexOf(document.activeElement as HTMLElement);
		const to = event.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
		event.preventDefault();
		items[to]?.focus();
	}
</script>

<div class="au-rc" class:sheet>
	<label class="au-find">
		<Search class="lc" aria-hidden="true" />
		<span class="sr-only">Find a record or a file</span>
		<input
			type="search"
			placeholder="Find a record or a file"
			autocomplete="off"
			bind:value={find}
			onkeydown={(e: KeyboardEvent) => {
				if (e.key === 'ArrowDown') {
					e.preventDefault();
					list?.querySelector<HTMLElement>('[data-choice]')?.focus();
				}
			}}
		/>
	</label>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrows move between its buttons) -->
	<div bind:this={list} class="au-rcl" role="group" aria-label="Record" onkeydown={rove}>
		{#if whole && !found}
			<button type="button" class="vm-i au-back" data-choice onclick={() => (whole = false)}>
				<ChevronLeft class="lc lead" aria-hidden="true" /><span class="vm-b">
					<span class="vm-t">{menus.recordsHeading}</span>
				</span>
			</button>
		{/if}
		{#if !found}
			<button
				type="button"
				class="vm-i"
				aria-pressed={value === null}
				data-choice
				onclick={() => {
					onChoose(null);
				}}
			>
				<span class="vm-b"><span class="vm-t au-strong">Every record</span></span>
				{#if value === null}<Check class="lc chk" aria-hidden="true" />{/if}
			</button>
			<div class="vm-h" aria-hidden="true">{whole ? menus.everythingLabel : menus.recordsHeading}</div>
		{/if}
		{#each shown.shown as c (c.id)}
			<button
				type="button"
				class="vm-i"
				aria-pressed={value === c.id}
				data-choice
				onclick={() => {
					onChoose(c.id);
				}}
			>
				<span class="vm-b"><span class="vm-t">{c.label}</span></span>
				{#if c.count !== undefined}<span class="vm-code">{c.count}</span>{/if}
				{#if value === c.id}<Check class="lc chk" aria-hidden="true" />{/if}
			</button>
		{:else}
			<p class="vm-f">Nothing is called that.</p>
		{/each}
		{#if shown.rest > 0}
			<p class="vm-f au-rcmore" aria-live="polite">
				{#if found}
					{shown.rest} more {shown.rest === 1 ? 'match' : 'matches'}: keep typing to narrow them.
				{:else}
					{shown.rest} more: type a few letters of a name to find {shown.rest === 1 ? 'it' : 'them'}.
				{/if}
			</p>
		{/if}
		{#if !whole && !found}
			<div class="au-sep" role="presentation"></div>
			<button type="button" class="vm-i" data-choice onclick={() => (whole = true)}>
				<span class="vm-b"><span class="vm-t">{menus.everythingLabel}</span></span>
				<ChevronRight class="lc lead" aria-hidden="true" />
			</button>
		{/if}
	</div>
</div>
