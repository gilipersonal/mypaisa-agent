<script lang="ts">
	// For the tests only (MA-40): the What changed card as the chat draws it, with the week already read into `client`,
	// the audit source, Hide amounts and the member's role given.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import type { AuditSource } from '#lib/api/audit.ts';
	import { changesCard } from '#lib/chat/changes.ts';
	import { provideAudit } from '#lib/components/audit/context.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideAdminFlag } from '#lib/components/shell/role.ts';
	import ChangesCard from './ChangesCard.svelte';

	let {
		source,
		client,
		hidden = false,
		admin = true
	}: { source: AuditSource; client: QueryClient; hidden?: boolean; admin?: boolean } = $props();

	// svelte-ignore state_referenced_locally
	setQueryClientContext(client);
	// svelte-ignore state_referenced_locally
	provideAudit(source);
	const privacy = new PrivacyMode(undefined);
	// svelte-ignore state_referenced_locally
	privacy.set(hidden);
	providePrivacy(privacy);
	// svelte-ignore state_referenced_locally
	provideAdminFlag(admin);
</script>

<ChangesCard card={changesCard('t1', '10:05')} onTap={() => undefined} />
