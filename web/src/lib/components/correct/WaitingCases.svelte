<script lang="ts">
	// For the tests only (MA-201, S1): a figure's waiting line as the shell would show it to an admin or to a member who
	// is not one, from a queue the test fills, so a test can read what each member sees.
	import { untrack } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideAdminFlag } from '#lib/components/shell/role.ts';
	import { provideCorrections, type CorrectionQueue } from './queue.svelte.ts';
	import Waiting from './Waiting.svelte';

	let {
		admin,
		queue,
		figure,
		hide = false
	}: { admin: boolean; queue: CorrectionQueue; figure: string; hide?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (hide ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	// rendered once, on the server: the props' first values are the case
	provideAdminFlag(untrack(() => admin));
	provideCorrections(untrack(() => queue));
</script>

<Waiting key={figure} />
