<script lang="ts">
	// A correction in place on a record's sheet (MA-217, MA-214; ARCHITECTURE §4.10; boards Correct a value, Correct a
	// rate, a date, a number of shares, a principal): the figure opens into a field holding it, the new value is typed,
	// before → after shows once it is one the figure can take, and Save sends it with the figure the screen showed.
	// Return saves; Escape or Cancel leaves the figure as it was. A value it cannot take says why under the field and
	// Save waits; a refusal from the write service says why above Save. Nothing is created or deleted here.
	import { onMount, untrack } from 'svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import { formatMoney } from '#lib/formatting/money.ts';
	import {
		dayText,
		parseRecordValue,
		recordChanges,
		recordDelta,
		recordProblem,
		recordValueText
	} from '#lib/wealth/record-correct.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import Words from './Words.svelte';

	let {
		edit,
		big = false,
		error,
		busy = false,
		onSave,
		onCancel
	}: {
		edit: RecordEdit;
		big?: boolean;
		/** Why the last Save was refused, if it was. */
		error: string | undefined;
		busy?: boolean;
		onSave: (value: string) => void;
		onCancel: () => void;
	} = $props();

	const uid = $props.id();

	/** The figure as it stands, written the way it is typed. */
	function asTyped(e: RecordEdit): string {
		if (e.kind === 'amount') return formatMoney(e.current, e.currency ?? 'GBP', { whole: true }).replace(/[^\d,]/g, '');
		if (e.kind === 'date') return dayText(e.current).replace(/^\w+ /, '');
		return e.current;
	}

	let typed = $state(untrack(() => asTyped(edit)));
	let field: HTMLInputElement | undefined = $state();
	const value = $derived(parseRecordValue(edit.kind, typed));
	const ready = $derived(recordChanges(edit, typed));
	const wrong = $derived(recordProblem(edit.kind, typed));
	const delta = $derived(ready && value !== undefined ? recordDelta(edit, value) : undefined);

	onMount(() => {
		field?.focus();
		field?.select();
	});

	function save(event: SubmitEvent) {
		event.preventDefault();
		if (ready && value !== undefined && !busy) onSave(value);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		onCancel();
	}
</script>

<form class="edit4" onsubmit={save} novalidate>
	<span id="{uid}-l" class="mp-foot mp-ink2">{edit.label}</span>
	<label class="edfield" class:sm={!big} class:bad={wrong !== undefined}>
		{#if edit.lead}<span aria-hidden="true">{edit.lead}</span>{/if}
		<input
			bind:this={field}
			bind:value={typed}
			type="text"
			inputmode={edit.kind === 'date' ? 'text' : 'decimal'}
			autocomplete="off"
			spellcheck="false"
			aria-labelledby="{uid}-l"
			aria-describedby={wrong ? `${uid}-w` : `${uid}-n`}
			aria-invalid={wrong ? 'true' : undefined}
			{onkeydown}
		/>
		{#if edit.unit}<span aria-hidden="true">{edit.unit}</span>{/if}
	</label>
	{#if wrong}
		<div id="{uid}-w" class="edwarn" role="alert"><CircleX class="lc" aria-hidden="true" />{wrong}</div>
	{:else}
		<div class="ba4" aria-live="polite">
			{#if ready && value !== undefined}
				<span class="mp-ink2">Before</span>
				<s><Words text={recordValueText(edit, edit.current)} /></s>
				<ArrowRight class="lc lc-s mp-ink2" aria-hidden="true" />
				<span class="mp-ink2">After</span>
				<b><Words text={recordValueText(edit, value)} /></b>
				{#if delta}<span class="mp-chip chip-s mp-add"><Words text={delta} /></span>{/if}
			{/if}
		</div>
	{/if}
	{#if error}
		<div class="edwarn" role="alert">
			<CircleX class="lc" aria-hidden="true" /><span>Not saved: <Words text={error} /></span>
		</div>
	{/if}
	<div class="btns4">
		<button type="submit" class="mp-btn mp-btn-primary min-h-11" aria-disabled={!ready || busy}>
			<Check class="lc lc-s" aria-hidden="true" />Save
		</button>
		<button type="button" class="mp-btn mp-btn-plain min-h-11" onclick={onCancel}>Cancel</button>
	</div>
	<p id="{uid}-n" class="mp-foot mp-ink2 pp">{edit.note}</p>
</form>
