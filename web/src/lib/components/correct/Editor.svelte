<script lang="ts">
	// The one correction in place (MA-201; board Web v4 · Correct in place, f1; ARCHITECTURE §4.10), on every page: the
	// tapped figure's row opens into this. The field holds the figure, selected, so a small change is a small edit; what
	// is typed is checked against the figure's type as it is typed (Save waits); before → after shows the change; a line
	// says what follows; Save reads "Saving…" and the field is read-only until the answer; a refusal from the write
	// service says why after "Not saved:", and the field stays open; if the figure read again is by then the one typed
	// (the answer was lost, not the Save), it says that instead (MA-459). Return saves and Esc cancels this editor alone,
	// even inside a dialog. Under Hide amounts a money figure first says it is hidden and offers "Show this figure":
	// only then does the figure reach the field, and Save, Cancel or "Hide it again" hides it again. Rates and dates are
	// not money and open at once. Nothing is created or deleted here.
	import { onMount, tick, untrack } from 'svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import {
		figureChanges,
		figureDelta,
		figureProblem,
		figureText,
		isCurrent,
		parseFigure,
		startsHidden,
		typedStart,
		type FigureEdit
	} from '#lib/wealth/edit.ts';

	let {
		edit,
		big = false,
		error,
		busy = false,
		onSave,
		onCancel
	}: {
		edit: FigureEdit;
		/** The record's own value, drawn large on its sheet. */
		big?: boolean;
		/** Why the write service refused the last Save, if it did. */
		error?: string | undefined;
		busy?: boolean;
		onSave: (value: string) => void;
		onCancel: () => void;
	} = $props();

	const privacy = usePrivacy();
	const uid = $props.id();
	/** The member asked to see this one hidden figure. */
	let shown = $state(false);
	const hidden = $derived(startsHidden(edit, privacy.on) && !shown);
	let typed = $state(untrack(() => typedStart(edit, startsHidden(edit, privacy.on))));
	let field: HTMLInputElement | undefined = $state();
	let showBtn: HTMLButtonElement | undefined = $state();

	const value = $derived(parseFigure(edit.kind, typed));
	const ready = $derived(figureChanges(edit, typed));
	const wrong = $derived(figureProblem(edit.kind, typed));
	/** The figure as this editor opened on it: a refusal reads the page again, so it can move while this is open. */
	const opened = untrack(() => edit.current);
	const already = $derived(
		error !== undefined && edit.current !== opened && value !== undefined && isCurrent(edit, value)
	);
	const delta = $derived(ready && value !== undefined ? figureDelta(edit, value) : undefined);
	/** Words that may carry an amount stay masked while the figure is hidden; once shown, this editor shows them. */
	const say = (t: string) => (privacy.on && !shown ? maskAmounts(t, true) : t);
	const sub = $derived(
		hidden ? 'Hide amounts is on' : shown ? 'Shown here only: the rest of the page stays hidden' : (edit.sub ?? '')
	);

	async function focusField() {
		await tick();
		field?.focus();
		field?.select();
	}

	onMount(() => {
		if (hidden) showBtn?.focus();
		else void focusField();
	});

	function show() {
		shown = true;
		typed = typedStart(edit, false);
		void focusField();
	}

	async function hideAgain() {
		shown = false;
		typed = '';
		await tick();
		showBtn?.focus();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!hidden && ready && value !== undefined && !busy) onSave(value);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		// Esc closes this editor and nothing around it: not the dialog it may sit in.
		event.preventDefault();
		event.stopPropagation();
		onCancel();
	}
</script>

<form class="cx-ed" class:big onsubmit={submit} novalidate data-testid={TestIDs.correctEditor}>
	<div class="cx-lbl">
		<span id="{uid}-t" class="mp-sub mp-w6">{say(edit.title)}</span>
		{#if sub}<span id="{uid}-s" class="mp-foot mp-ink2">{say(sub)}</span>{/if}
	</div>
	{#if hidden}
		<div class="cx-hid">
			<EyeOff class="lc lc-s" aria-hidden="true" />
			<span class="mp-sub pp">
				{edit.kind === 'account' || edit.kind === 'written'
					? 'This number is hidden while amounts are hidden.'
					: 'The value is hidden, like every amount on the page.'} Show it here to correct it: only this figure and its before
				→ after show, and they hide again when you Save or Cancel.
			</span>
		</div>
		<div class="cx-btns">
			<button
				bind:this={showBtn}
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				data-testid={TestIDs.correctShow}
				{onkeydown}
				onclick={show}
			>
				<Eye class="lc lc-s" aria-hidden="true" />Show this figure
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				data-testid={TestIDs.correctCancel}
				{onkeydown}
				onclick={onCancel}
			>
				Cancel
			</button>
		</div>
	{:else}
		<label class="cx-in" class:big class:bad={wrong !== undefined} class:ro={busy}>
			{#if edit.lead}<span class="u" aria-hidden="true">{edit.lead}</span>{/if}
			<input
				bind:this={field}
				bind:value={typed}
				type="text"
				inputmode={edit.kind === 'account'
					? 'numeric'
					: edit.kind === 'date' || edit.kind === 'month' || edit.kind === 'text' || edit.kind === 'written'
						? 'text'
						: 'decimal'}
				autocomplete="off"
				spellcheck="false"
				readonly={busy}
				aria-labelledby="{uid}-t{sub ? ` ${uid}-s` : ''}"
				aria-describedby={wrong ? `${uid}-w` : edit.note ? `${uid}-n` : undefined}
				aria-invalid={wrong ? 'true' : undefined}
				data-testid={TestIDs.correctField}
				{onkeydown}
			/>
			{#if edit.unit}<span class="u" aria-hidden="true">{edit.unit}</span>{/if}
		</label>
		{#if wrong}
			<div id="{uid}-w" class="cx-warn" role="alert"><CircleX class="lc" aria-hidden="true" /><span>{wrong}</span></div>
		{:else}
			<div class="cx-ba" aria-live="polite">
				{#if ready && value !== undefined}
					<span class="mp-foot mp-ink2">Before</span>
					<s>{edit.before}</s>
					<ArrowRight class="lc lc-s mp-ink2" aria-hidden="true" />
					<span class="mp-foot mp-ink2">After</span>
					<b>{figureText(edit, value)}</b>
					{#if delta}<span class="mp-chip chip-s mp-add">{delta}</span>{/if}
				{/if}
			</div>
		{/if}
		{#if already}
			<p class="mp-foot pp" role="status">The figure on record is now the one you typed. Cancel closes this.</p>
		{:else if error}
			<div class="cx-warn" role="alert">
				<CircleX class="lc" aria-hidden="true" /><span>Not saved: {say(error)}</span>
			</div>
		{/if}
		{#if shown}
			<button
				type="button"
				class="mp-btn mp-btn-plain mp-btn-small cx-hide"
				{onkeydown}
				onclick={() => void hideAgain()}
			>
				<EyeOff class="lc lc-s" aria-hidden="true" />Hide it again
			</button>
			<p class="mp-foot mp-ink2 pp">Save or Cancel hides it again.</p>
		{:else if edit.note}
			<p id="{uid}-n" class="mp-foot mp-ink2 pp">{say(edit.note)}</p>
		{/if}
		<div class="cx-btns">
			<button
				type="submit"
				class="mp-btn mp-btn-primary mp-btn-small"
				class:cx-busy={busy}
				aria-disabled={!ready || busy}
				data-testid={TestIDs.correctSave}
				{onkeydown}
			>
				{#if busy}
					<LoaderCircle class="lc lc-s" aria-hidden="true" />Saving…
				{:else}
					<Check class="lc lc-s" aria-hidden="true" />Save
				{/if}
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				data-testid={TestIDs.correctCancel}
				{onkeydown}
				onclick={onCancel}
			>
				Cancel
			</button>
			<span class="cx-keys" aria-hidden="true"><kbd>Return</kbd> saves · <kbd>Esc</kbd> cancels</span>
		</div>
	{/if}
</form>
