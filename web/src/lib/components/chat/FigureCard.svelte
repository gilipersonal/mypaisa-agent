<script lang="ts">
	// A figure from the engine (board 2a): never from the model. Its source sits under it. The engine sends it in pounds;
	// it is shown in the currency the member reads every figure in, at the day's rates (MA-213), so it changes with the
	// head's currency pill as Home and the Projection do.
	import { createQuery } from '@tanstack/svelte-query';
	import { ratesQuery } from '#lib/api/queries.ts';
	import type { FigureCard } from '#lib/cards/kinds.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { shownIn } from '#lib/formatting/fx.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';

	let { card, privacy = false }: { card: FigureCard; privacy?: boolean } = $props();
	const choice = useHeaderChoice();
	const source = useWealth();
	const rates = createQuery(() => ratesQuery(source));
	const body = $derived(card.body);
	const shown = $derived(shownIn(body.value, choice.currency, rates.data));
	const value = $derived(maskedMoney(shown.amount, shown.currency, privacy, { whole: true }));
	const was = $derived.by(() => {
		if (!body.was) return '';
		const before = shownIn(body.was.value, choice.currency, rates.data);
		return `It was ${maskedMoney(before.amount, before.currency, privacy, { whole: true })} ${body.was.why}`;
	});
</script>

<div class="cc cc-fig">
	<span class="mp-over mp-ink2">{body.over}</span>
	<span class="mp-num-l">{value}</span>
	{#if was}<span class="mp-foot mp-ink2">{was}</span>{/if}
</div>
<span class="aimeta">{body.source}</span>
