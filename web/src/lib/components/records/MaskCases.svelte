<script lang="ts">
	// For the tests only (MA-95): one amount at each door's mask component, under Hide amounts on or off, so a test can
	// render it and read what a member sees.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import AdminMoney from '../admin/Money.svelte';
	import Stepper from '../admin/Stepper.svelte';
	import AuditFig from '../audit/Fig.svelte';
	import RecordsMoney from './Money.svelte';
	import Words from './Words.svelte';
	import type { MaskCase } from './mask-cases.ts';

	let { on, c }: { on: boolean; c: MaskCase } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

{#if c.kind === 'records'}<RecordsMoney fig={c.fig} />{:else if c.kind === 'words'}<Words
		text={c.text}
		secrets={c.secrets ?? []}
	/>{:else if c.kind === 'admin'}<AdminMoney amt={c.amt} />{:else if c.kind === 'audit'}<AuditFig
		m={c.m}
	/>{:else}<Stepper value={c.value} sign={c.sign} label="The ceiling" sub="a month" />{/if}
