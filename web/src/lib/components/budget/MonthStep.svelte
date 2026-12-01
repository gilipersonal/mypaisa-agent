<script lang="ts">
	// The month (MA-96, boards 1 and 13): a stepper with the month's name as a menu, so it grows with any number of
	// months. The arrows step a month back or on; past the first month or the open one an arrow says why it cannot.
	// The menu is the header's own: a popover from 600 px, a sheet from the bottom under it.
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PillChoice, { type PillRow } from '#lib/components/header/PillChoice.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { BudgetMonthRow, BudgetView } from '#lib/wealth/budget.ts';
	import { saidText } from './said.ts';

	let {
		month,
		months,
		note,
		compact,
		onPick
	}: {
		month: BudgetView['month'];
		months: readonly BudgetMonthRow[];
		note: string;
		compact: boolean;
		onPick: (id: string) => void;
	} = $props();

	const privacy = usePrivacy();
	const rows = $derived<PillRow[]>(
		months.map((m) => ({
			id: m.id,
			title: m.label,
			sub: saidText(m.menu, privacy.on),
			chip: { text: m.open ? 'Open' : 'Closed', class: m.open ? 'mp-hold' : 'mp-neutral' }
		}))
	);
</script>

<div class="mrow">
	<div class="mstep" role="group" aria-label="Month">
		<button
			type="button"
			class="iconbtn rnd"
			aria-disabled={!month.prev}
			aria-label={month.prev ? `Previous month: ${month.prev.label}` : (month.prevNote ?? 'No month before')}
			onclick={() => {
				if (month.prev) onPick(month.prev.id);
			}}
		>
			<ChevronLeft class="lc" aria-hidden="true" />
		</button>
		<PillChoice
			value={month.id}
			{rows}
			heading="Month"
			label="{month.label}. Choose a month"
			pillClass="vpill mon"
			footer={note}
			{compact}
			onChoose={onPick}
		>
			{#snippet pill()}<span>{month.label}</span><span class="mp-chip chip-s {month.open ? 'mp-hold' : 'mp-neutral'}">
					{month.open ? 'Open' : 'Closed'}
				</span>{/snippet}
		</PillChoice>
		<button
			type="button"
			class="iconbtn rnd"
			aria-disabled={!month.next}
			aria-label={month.next ? `Next month: ${month.next.label}` : (month.nextNote ?? 'No month after')}
			onclick={() => {
				if (month.next) onPick(month.next.id);
			}}
		>
			<ChevronRight class="lc" aria-hidden="true" />
		</button>
	</div>
</div>
