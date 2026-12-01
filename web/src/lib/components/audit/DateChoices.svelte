<script lang="ts">
	// The Date filter (MA-184, board 2): four ranges, each with the days it covers, and two date fields for any other.
	// From 600 px it is the Date menu's body; under it the Filters sheet draws the same ranges as chips.
	import Check from '@lucide/svelte/icons/check';
	import type { DateRange, FilterMenus } from '#lib/api/audit.ts';
	import { isoDay, sameRange } from './view.ts';

	let {
		menus,
		value,
		chips = false,
		onChoose
	}: {
		menus: FilterMenus;
		value: DateRange;
		/** Under 600 px: the ranges as chips, and Choose dates as one of them. */
		chips?: boolean;
		onChoose: (range: DateRange) => void;
	} = $props();

	let from = $state('');
	let to = $state('');
	let choosing = $state(false);
	$effect.pre(() => {
		from = value.kind === 'dates' ? value.from : menus.from;
		to = value.kind === 'dates' ? value.to : menus.to;
		choosing = value.kind === 'dates';
	});
	const dates = $derived.by((): DateRange | null => {
		const a = isoDay(from);
		const b = isoDay(to);
		return a && b ? { kind: 'dates', from: a, to: b } : null;
	});
	let list: HTMLElement | undefined = $state();

	function rove(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		const items = [...(list?.querySelectorAll<HTMLElement>('[data-choice]') ?? [])];
		const at = items.indexOf(document.activeElement as HTMLElement);
		if (at < 0) return;
		const to = event.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
		event.preventDefault();
		items[to]?.focus();
	}
</script>

{#if chips}
	<div class="au-chips" role="group" aria-label="Date">
		{#each menus.ranges as r (r.label)}
			<button
				type="button"
				class="au-lchip"
				aria-pressed={sameRange(r.range, value) && !choosing}
				onclick={() => {
					choosing = false;
					onChoose(r.range);
				}}
			>
				{r.label}
			</button>
		{/each}
		<button type="button" class="au-lchip" aria-pressed={choosing} onclick={() => (choosing = true)}>
			Choose dates
		</button>
	</div>
	{#if choosing}
		<div class="au-dfields">
			<label class="au-dfield">
				<span>From</span><input
					type="date"
					bind:value={from}
					onchange={() => {
						if (dates) onChoose(dates);
					}}
				/>
			</label>
			<label class="au-dfield">
				<span>To</span><input
					type="date"
					bind:value={to}
					onchange={() => {
						if (dates) onChoose(dates);
					}}
				/>
			</label>
		</div>
	{/if}
{:else}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrows move between its buttons) -->
	<div bind:this={list} class="au-rcl" role="group" aria-label="Date" onkeydown={rove}>
		{#each menus.ranges as r (r.label)}
			{@const on = sameRange(r.range, value)}
			<button
				type="button"
				class="vm-i"
				aria-pressed={on}
				data-choice
				onclick={() => {
					onChoose(r.range);
				}}
			>
				<span class="vm-b"><span class="vm-t">{r.label}</span><span class="vm-s">{r.sub}</span></span>
				{#if on}<Check class="lc chk" aria-hidden="true" />{/if}
			</button>
		{/each}
		<div class="au-sep" role="presentation"></div>
		<div class="vm-h" aria-hidden="true">Choose dates</div>
		<div class="au-dfields">
			<label class="au-dfield"><span>From</span><input type="date" bind:value={from} /></label>
			<label class="au-dfield"><span>To</span><input type="date" bind:value={to} /></label>
		</div>
		<button
			type="button"
			class="mp-btn mp-btn-tinted mp-btn-small au-showd"
			disabled={dates === null}
			onclick={() => {
				if (dates) onChoose(dates);
			}}
		>
			Show these dates
		</button>
	</div>
{/if}
