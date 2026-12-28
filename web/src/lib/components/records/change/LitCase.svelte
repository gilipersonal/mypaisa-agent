<script lang="ts">
	// For the tests only (MA-492): one lit figure, with amounts hidden or not.
	import type { ComponentProps } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Lit from './Lit.svelte';

	let { hidden = false, ...props }: ComponentProps<typeof Lit> & { hidden?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (hidden ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<Lit {...props} />
