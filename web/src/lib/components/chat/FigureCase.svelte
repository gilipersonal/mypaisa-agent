<script lang="ts">
	// For the tests only (MA-488): a figure card in the member's currency, before the day's rates are read or after.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { wealthKeys } from '#lib/api/queries.ts';
	import type { FigureCard as Card } from '#lib/cards/kinds.ts';
	import { HeaderChoice, provideHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import type { Rates } from '#lib/formatting/fx.ts';
	import type { DisplayCurrency } from '#lib/wealth/overview.ts';
	import FigureCard from './FigureCard.svelte';

	let {
		card,
		currency,
		rates,
		privacy = false
	}: { card: Card; currency: DisplayCurrency; rates?: Rates; privacy?: boolean } = $props();
	const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
	// svelte-ignore state_referenced_locally
	if (rates) client.setQueryData(wealthKeys.rates, rates);
	setQueryClientContext(client);
	provideWealth({ rates: () => new Promise<Rates>(() => undefined) } as unknown as WealthSource);
	const choice = provideHeaderChoice(new HeaderChoice());
	// svelte-ignore state_referenced_locally
	choice.setCurrency(currency);
</script>

<FigureCard {card} {privacy} />
