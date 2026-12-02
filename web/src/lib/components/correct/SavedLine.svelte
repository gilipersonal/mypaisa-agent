<script lang="ts">
	// What a row keeps once a correction is saved (MA-201; board Web v4 · Correct in place, f1, saved): "Saved", popped
	// once, and the one audit line every page writes ("Audit · record · field before → after · who · day time · in
	// place"), what follows from it, and Open in Audit. A correction that waited offline says when it was sent instead.
	// Every amount in it hides under Hide amounts.
	import { resolve } from '$app/paths';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import { AUDIT } from '#lib/components/records/places.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Saved } from '#lib/wealth/projection.ts';

	let {
		saved,
		head = 'Saved'
	}: {
		saved: Saved;
		/** "Saved", or "Sent at 10:09, when you were back online". */
		head?: string;
	} = $props();

	const privacy = usePrivacy();
</script>

<div class="cx-saved" role="status" data-testid={TestIDs.correctSaved}>
	{#key saved.audit}
		<span class="cx-ok"><CircleCheck class="lc lc-s" aria-hidden="true" />{head}</span>
	{/key}
	<div class="cx-aud">
		<ClipboardCheck class="lc" aria-hidden="true" />
		<span>
			{maskAmounts(saved.audit, privacy.on)}.{saved.follow ? ` ${maskAmounts(saved.follow, privacy.on)}` : ''}
			<a class="cx-open" href={resolve(AUDIT)}>Open in Audit</a>
		</span>
	</div>
</div>
