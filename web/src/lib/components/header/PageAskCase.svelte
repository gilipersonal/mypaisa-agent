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
	import { HeaderChoice, provideHeaderChoice } from './choice.svelte.ts';

	let {
		page,
		id,
		hidden = false,
		source,
		client = new QueryClient()
	}: {
		page: 'home' | 'assets' | 'debts' | 'budget' | 'projection';
		id?: string;
		hidden?: boolean;
		source: WealthSource;
		client?: QueryClient;
	} = $props();

	// svelte-ignore state_referenced_locally
	setQueryClientContext(client);
	// svelte-ignore state_referenced_locally
	provideWealth(source);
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
	/>{:else if page === 'debts'}<DebtsScreen {id} />{:else if page === 'budget'}<BudgetPage />{:else}<ProjectionPage
	/>{/if}
