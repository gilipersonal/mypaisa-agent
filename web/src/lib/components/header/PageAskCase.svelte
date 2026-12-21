<script lang="ts">
	// For the tests only (MA-80): one page drawn as the shell draws it, so a test can read its head's Ask: before the
	// figures are read, or with the record or the month already read into `client`.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import BudgetPage from '#lib/components/budget/BudgetPage.svelte';
	import HomePage from '#lib/components/home/HomePage.svelte';
	import ProjectionPage from '#lib/components/projection/ProjectionPage.svelte';
	import AssetsScreen from '#lib/components/records/AssetsScreen.svelte';
	import DebtsScreen from '#lib/components/records/DebtsScreen.svelte';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { AppearanceSetting, provideAppearance } from '#lib/components/shell/appearance.svelte.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideAdminFlag } from '#lib/components/shell/role.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { CorrectionQueue, provideCorrections } from '#lib/components/correct/queue.svelte.ts';
	import { DEFAULT_MEMBER } from '#lib/stub/household.ts';
	import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
	import { HeaderChoice, provideHeaderChoice } from './choice.svelte.ts';

	let {
		page,
		id,
		investments = false,
		hidden = false,
		source,
		client = new QueryClient()
	}: {
		page: 'home' | 'assets' | 'debts' | 'budget' | 'projection';
		id?: string;
		/** Every investment together, open on Assets (MA-459). */
		investments?: boolean;
		hidden?: boolean;
		source: WealthSource;
		client?: QueryClient;
	} = $props();

	// svelte-ignore state_referenced_locally
	setQueryClientContext(client);
	// svelte-ignore state_referenced_locally
	provideWealth(source);
	// The shell's offline correction queue (MA-201), here online and kept in memory: the pages' editors need it.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a test's storage, never rendered
	const store = new Map<string, string>();
	provideCorrections(
		new CorrectionQueue(
			new CorrectionOutbox({
				getItem: (k) => store.get(k) ?? null,
				setItem: (k, v) => void store.set(k, v),
				removeItem: (k) => void store.delete(k)
			}),
			// svelte-ignore state_referenced_locally
			source,
			() => undefined,
			{ online: () => true, addEventListener: () => undefined, removeEventListener: () => undefined },
			DEFAULT_MEMBER
		)
	);
	providePrivacy(
		new PrivacyMode({
			getItem: () => (hidden ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	provideHeaderChoice(new HeaderChoice());
	provideAppearance(new AppearanceSetting());
	provideAdminFlag(true);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
</script>

{#if page === 'home'}<HomePage />{:else if page === 'assets'}<AssetsScreen
		{id}
		{investments}
	/>{:else if page === 'debts'}<DebtsScreen {id} />{:else if page === 'budget'}<BudgetPage />{:else}<ProjectionPage
	/>{/if}
