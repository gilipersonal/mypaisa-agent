<script lang="ts">
	// The second check in a browser (ARCHITECTURE §4.5, MA-76; board Web v4 · Register in the chat 1a, and Web v4 · Delete
	// and restore g1 and gs): a dialog over the sheet, a sheet over the chat on a phone, the member's passkey first, then
	// Apple again, bound to this one change for five minutes. A failed passkey offers it again and Apple instead, in red; a
	// spent check offers Start the check again; Cancel does nothing. The card that opens it keeps the check's state and its
	// clock, and says in its own words what the check is for: a new kind's approval (MA-197), a delete or a restore
	// (MA-309).
	import { Dialog } from 'bits-ui';
	import Hourglass from '@lucide/svelte/icons/hourglass';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { CheckEvent, CheckState } from '#lib/cards/kind-approval.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/register.css';

	/** One step's words: the alert in red (a failed or a spent check), the rest of the paragraph, and the foot line. */
	export interface StepWords {
		alert?: string;
		text: string;
		foot: string;
	}

	let {
		open = $bindable(false),
		check,
		words,
		rows,
		onStep
	}: {
		open?: boolean;
		check: CheckState;
		words: { ask: StepWords; failed: StepWords; timedout: StepWords };
		rows: { label: string; value: string }[];
		onStep: (event: CheckEvent) => void;
	} = $props();

	const said = $derived(
		check.step === 'failed' ? words.failed : check.step === 'timedout' ? words.timedout : words.ask
	);

	/** Esc closes the check, not the chat sheet under it (the shell's Esc closes the sheet). */
	function esc(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		onStep('cancel');
	}
</script>

<Dialog.Root
	bind:open
	onOpenChange={(o: boolean) => {
		if (!o) onStep('cancel');
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim rg-scrim" />
		<Dialog.Content
			class="mp rg-dlg"
			escapeKeydownBehavior="ignore"
			onkeydown={esc}
			data-testid={TestIDs.chatSecondCheck}
		>
			<span class="grab" aria-hidden="true"></span>
			<span class="dlg-ic" class:bad={check.step !== 'ask'} aria-hidden="true">
				{#if check.step === 'failed'}<TriangleAlert class="lc" />
				{:else if check.step === 'timedout'}<Hourglass class="lc" />
				{:else}<ShieldCheck class="lc" />{/if}
			</span>
			<Dialog.Title class="mp-t3 dlg-t">
				{check.step === 'failed'
					? 'That didn’t work'
					: check.step === 'timedout'
						? 'The check timed out'
						: 'Check it’s you'}
			</Dialog.Title>
			<Dialog.Description class="pp mp-sub">
				{#if said.alert}<b class="c-alert" role="alert">{said.alert}</b>{/if}
				{said.text}
			</Dialog.Description>
			<div class="dlg-what">
				{#each rows as row (row.label)}
					<div class="kvr"><span class="kvl">{row.label}</span><span class="kvv">{row.value}</span></div>
				{/each}
			</div>
			<div class="dlg-acts">
				{#if check.step === 'timedout'}
					<button
						type="button"
						class="mp-btn mp-btn-primary"
						onclick={() => {
							onStep('again');
						}}
					>
						Start the check again
					</button>
				{:else}
					<button
						type="button"
						class="mp-btn mp-btn-primary"
						onclick={() => {
							onStep('passkey');
						}}
					>
						<KeyRound class="lc" aria-hidden="true" />{check.step === 'failed'
							? 'Try your passkey again'
							: 'Use your passkey'}
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-tinted"
						onclick={() => {
							onStep('apple');
						}}
					>
						Sign in with Apple again
					</button>
				{/if}
				<button
					type="button"
					class="mp-btn mp-btn-plain"
					onclick={() => {
						onStep('cancel');
					}}
				>
					Cancel
				</button>
			</div>
			<p class="pp mp-foot mp-ink2">{said.foot}</p>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
