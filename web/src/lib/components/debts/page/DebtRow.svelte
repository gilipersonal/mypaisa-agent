<script lang="ts">
	// One debt as a line of a list (MA-496): its island, its name, its terms and what is owed. A press opens its own page.
	import { resolve } from '$app/paths';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import { saidOf } from '../card/credit.ts';
	import { rowOf } from '../facts.ts';
	import Isle from '../isle/Isle.svelte';
	import { tint } from '../bits/tint.ts';
	import type { DebtLook } from '../parts.ts';
	import { fullName } from './months.ts';
	import { untilOf } from './order.ts';
	import Terms from './Terms.svelte';
	import type { Walk } from './walk.svelte.ts';

	let { walk, debt, look }: { walk: Walk; debt: DebtOnPage; look: DebtLook | undefined } = $props();
	const privacy = usePrivacy();
	const row = $derived(rowOf(walk.page, debt.id));
	const now = $derived(saidOf(debt.now, ''));
</script>

<a class="dr-row {look ? tint(look) : ''}" href={resolve('/debts/[id]', { id: debt.id })}>
	<span class="ic">
		{#if look}<Isle {...look} size={52} />{/if}
	</span>
	<span class="tx">
		<b>{fullName(debt)}</b>
		<span><Terms {debt} until={untilOf(debt)} more={privacy.on ? undefined : row?.repaid?.text} /></span>
	</span>
	<span class="am">
		<b><Money fig={now.fig} /></b>
		{#if row?.alt}<span><Money fig={saidOf(row.fig).fig} /></span>{/if}
		{#if now.credit}<span>{now.note}</span>{/if}
		{#if debt.pct}<span>{debt.pct}</span>{/if}
	</span>
</a>
