<script lang="ts">
	// What a row keeps once a correction is saved (MA-201; board Web v4 · Correct in place, f1, saved): "Saved", popped
	// once, and the one audit line every page writes ("Audit · record · field before → after · who · day time · in
	// place"), what follows from it, and Open in Audit. A correction that waited offline says when it was sent instead.
	// Every amount in it hides under Hide amounts. A line written from the api's answer (MA-459) has no Open in Audit:
	// Audit still reads stub data, so the row would not be there.
	import { resolve } from '$app/paths';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import { AUDIT } from '#lib/components/records/places.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeptLine } from '#lib/wealth/edit.ts';
	import type { Saved } from '#lib/wealth/projection.ts';

	let {
		saved,
		head = 'Saved'
	}: {
		saved: Saved | KeptLine;
		/** "Saved", or "Sent at 10:09, when you were back online". */
		head?: string;
	} = $props();

	const privacy = usePrivacy();
	const fromApi = $derived('fromApi' in saved);
	const line = $derived(privacy.on && 'fromApi' in saved ? saved.hidden : maskAmounts(saved.audit, privacy.on));
</script>

<div class="cx-saved" role="status" data-testid={TestIDs.correctSaved}>
	{#key saved.audit}
		<span class="cx-ok"><CircleCheck class="lc lc-s" aria-hidden="true" />{head}</span>
	{/key}
	<div class="cx-aud">
		<ClipboardCheck class="lc" aria-hidden="true" />
		<span>
			{line}.{saved.follow ? ` ${maskAmounts(saved.follow, privacy.on)}` : ''}
			{#if !fromApi}<a class="cx-open" href={resolve(AUDIT)}>Open in Audit</a>{/if}
		</span>
	</div>
</div>
