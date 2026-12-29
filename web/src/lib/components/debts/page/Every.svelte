<script lang="ts">
	// Every loan (MA-496, 1d): the largest few as fields of their own colour, each with its island, what is owed and its own
	// small range before the whole. A press comes near to it in the picture. The rest are one press on, in a list with a
	// search and an order, and what they come to is said on the way there.
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { inOrder } from '../facts.ts';
	import Isle from '../isle/Isle.svelte';
	import Hill from './Hill.svelte';
	import { fullName, untilWord, type Loan } from './months.ts';
	import Terms from './Terms.svelte';
	import { tint } from '../bits/tint.ts';
	import type { Walk } from './walk.svelte.ts';

	let {
		walk,
		phone,
		onnear,
		onlist
	}: { walk: Walk; phone: boolean; onnear: (id: string) => void; onlist: () => void } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const GAP = 12;
	let wide = $state(0);

	const cols = $derived(phone ? 2 : Math.min(5, Math.max(3, Math.floor((wide + GAP) / 210))));
	const every = $derived(
		inOrder(walk.page.drawn.debts, privacy.on).flatMap((d) => {
			const loan = walk.find(d.id);
			return loan ? [loan] : [];
		})
	);
	/** One row on a laptop and two on a phone, the first across two places where there is room for it. */
	const kept = $derived(every.length <= cols - 1 ? every.length : phone ? 3 : Math.max(3, cols - 1));
	const some = $derived(every.slice(0, kept));
	const rest = $derived(every.length - some.length);
	/** What the ones not shown come to: the api says it of the last one shown, in its own order alone. */
	const after = $derived(privacy.on ? undefined : some.at(-1)?.after);
	const spans = $derived.by(() => {
		if (some.length === 1) return [cols];
		const one = some.map(() => 1);
		let spare = phone ? some.length % 2 : cols - some.length;
		for (let i = 0; spare > 0; i = (i + 1) % one.length, spare--) one[i] = (one[i] ?? 1) + 1;
		return one;
	});
	const cell = $derived((wide - GAP * (cols - 1)) / cols);
	const across = (span: number) => Math.max(0, Math.round(cell * span + GAP * (span - 1)));
	const head = (loan: Loan) =>
		walk.page.summary.chart?.switches.flatMap((s) => (s.id === 'loan' ? s.parts : [])).find((p) => p.id === loan.id)
			?.head ?? loan.title;
	const sheet = (id: string) => walk.sheets.filter((s) => s.id === id);
	const label = $derived(rest === 0 ? 'Show all as a list' : `Show all ${String(every.length)}`);
</script>

{#snippet more()}
	<button type="button" class="dr-more" data-testid={TestIDs.debtsList} onclick={onlist}>
		<span>
			{label}{#if rest > 0 && after}{`. The other ${String(rest)} ${rest === 1 ? 'comes' : 'come'} to `}<Money
					fig={after}
				/>{/if}
		</span>
	</button>
{/snippet}

{#if every.length > 0}
	<section class="dr-sec dr-every" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">{every.length === 1 ? 'The one loan' : 'Every loan'}</h2>
			{#if every.length > 1}
				<span>
					{privacy.on
						? 'heights are even'
						: phone
							? 'each against all we owe'
							: 'each stands before all we owe, on one scale'}
				</span>
			{/if}
			{#if !phone}{@render more()}{/if}
		</div>
		<ul class="dr-cards" style:--n={cols} bind:clientWidth={wide}>
			{#each some as loan, i (loan.id)}
				{@const until = untilWord(loan, walk.today)}
				<li style:grid-column="span {spans[i] ?? 1}">
					<button
						type="button"
						class="dr-card {tint(loan.look)}"
						data-loan={loan.id}
						onclick={() => {
							onnear(loan.id);
						}}
					>
						<span class="kd">{head(loan)}</span>
						<span class="nm">{loan.short}<span class="sr-only">, {fullName(loan)}</span></span>
						<span class="ic"><Isle {...loan.look} size={phone ? ((spans[i] ?? 1) > 1 ? 58 : 50) : 62} pale /></span>
						<b class="fg"><Money fig={loan.now} /></b>
						<span class="no">
							{#if phone}{until}{:else}<Terms debt={loan} {until} />{/if}
						</span>
						<Hill
							t={walk.t}
							sheets={sheet(loan.id)}
							all={every.length > 1 ? walk.sheets : undefined}
							width={across(spans[i] ?? 1)}
							height={phone ? 40 : 38}
							hidden={privacy.on}
						/>
						<span class="sr-only">Go nearer</span>
					</button>
				</li>
			{/each}
		</ul>
		{#if phone}{@render more()}{/if}
	</section>
{/if}
