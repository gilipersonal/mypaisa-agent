<script lang="ts">
	// For the tests only (MA-459): Home's Largest assets with one record's value just saved in place, as the page hands
	// its cards the corrections, so a test can read the line its row keeps.
	import { CorrectionQueue, provideCorrections } from '#lib/components/correct/queue.svelte.ts';
	import type { RecordCorrecting } from '#lib/components/correct/record-correcting.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideAdminFlag } from '#lib/components/shell/role.ts';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
	import type { Part } from '#lib/wealth/overview.ts';
	import CardParts from './CardParts.svelte';

	let { parts, c, on = false }: { parts: Part[]; c: RecordCorrecting; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	provideAdminFlag(true);
	provideCorrections(
		new CorrectionQueue(
			new CorrectionOutbox(undefined),
			{} as WealthSource,
			() => undefined,
			{ online: () => true, addEventListener: () => undefined, removeEventListener: () => undefined },
			'akash'
		)
	);
</script>

<CardParts title="Home" {parts} {c} />
