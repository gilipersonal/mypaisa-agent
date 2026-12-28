<script lang="ts">
	// For the tests only (MA-489): the picture of a home, a flat being built or a record's slice, inside the shell's
	// privacy and actions, so a test can draw one with a part lit or a What if tried, and read what a member sees and hears.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Flat from './Flat.svelte';
	import Home from './Home.svelte';
	import type { Sampled } from './home-samples.ts';
	import { PicState } from './pic.svelte.ts';
	import Slice from './Slice.svelte';

	interface Props {
		sheet: Sampled;
		lit?: string;
		/** The stop of its What if that is tried. */
		tried?: number;
		masked?: boolean;
		/** What is lit and tried, for whoever drives it. */
		pic?: PicState;
	}
	let { sheet, lit, tried, masked = false, pic = new PicState(() => sheet.picture) }: Props = $props();
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
		if (lit !== undefined) pic.lit = lit;
		if (tried !== undefined) pic.stop = sheet.trail?.whatIf?.stops[tried];
	}
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	const draw = $derived(sheet.picture.draw);
</script>

{#if draw.kind === 'home'}
	<Home {draw} {sheet} {pic} {masked} />
{:else if draw.kind === 'flat'}
	<Flat {draw} {sheet} {pic} {masked} />
{:else}
	<Slice {draw} {sheet} {pic} {masked} />
{/if}
