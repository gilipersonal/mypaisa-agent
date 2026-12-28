<script lang="ts">
	// For the tests only (MA-489): a deposit's stairs, an MIS's calendar or a term's drawing inside the shell's privacy and
	// actions, so a test can draw one with a part lit or a rate tried, and read what a member sees and hears.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Payouts from './Payouts.svelte';
	import { PicState } from './pic.svelte.ts';
	import type { TermSheet } from './steps-samples.ts';
	import Steps from './Steps.svelte';
	import Term from './Term.svelte';

	let {
		sheet,
		lit,
		tried,
		masked = false
	}: { sheet: TermSheet; lit?: string; tried?: number; masked?: boolean } = $props();
	const pic = new PicState(() => sheet.picture);
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
		if (lit !== undefined) pic.lit = lit;
		if (tried !== undefined) {
			pic.trying = true;
			pic.stop = sheet.trail?.whatIf?.stops[tried];
		}
	}
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	const draw = $derived(sheet.picture.draw);
</script>

{#if draw.kind === 'steps'}
	<Steps {draw} {sheet} {pic} {masked} />
{:else if draw.kind === 'payouts'}
	<Payouts {draw} {sheet} {pic} {masked} />
{:else}
	<Term {draw} {sheet} {pic} {masked} />
{/if}
