<script lang="ts">
	// For the tests only (MA-473): one run's detail, in one column or on two sides, amounts shown.
	import type { RunDetail as Detail } from '#lib/api/audit.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import RunDetail from './RunDetail.svelte';

	let { run, wide = false, back }: { run: Detail; wide?: boolean; back?: { href: string; label: string } } = $props();
	providePrivacy(new PrivacyMode(undefined));
</script>

<RunDetail {run} {wide} {back} />
