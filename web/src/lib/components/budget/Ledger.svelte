<script lang="ts">
	// The month as one ledger (MA-96, board 1): its lines add up to the surplus, each a button that opens what makes it
	// beside the ledger; the line that put the School fees pot in carries its audit row, with Undo for an admin (MA-263).
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { BRISK } from '#lib/components/loading/count.ts';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import type { BudgetAudit, BudgetLedger, LedgerLineId } from '#lib/wealth/budget.ts';
	import BudgetSaid from './BudgetSaid.svelte';
	import Chip from './Chip.svelte';

	let {
		ledger,
		selected,
		open,
		count = false,
		undoError,
		onPick,
		onUndo
	}: {
		ledger: BudgetLedger;
		selected: LedgerLineId;
		/** The month is open: its heading says so. */
		open: boolean;
		/** The planned surplus counts up as the page first shows it (MA-390 1c, t9). */
		count?: boolean;
		undoError?: string | undefined;
		onPick: (id: LedgerLineId) => void;
		onUndo: (audit: BudgetAudit) => void;
	} = $props();

	const privacy = usePrivacy();
	const mask = (t: string) => maskAmounts(t, privacy.on);
</script>

<section class="mp-card cpad bud-ledger" aria-label="{ledger.title}, line by line">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="mp-t2 pp">{ledger.title}</h2>
		<Chip chip={ledger.chip} />
	</div>
	<span class="mp-foot mp-ink2">{ledger.meta}</span>
	<div class="lg" aria-live="polite">
		{#each ledger.lines as line (line.id)}
			<button
				type="button"
				class="lgl"
				class:sel={selected === line.id}
				aria-expanded={selected === line.id}
				aria-controls="bud-detail-h"
				onclick={() => {
					onPick(line.id);
				}}
			>
				<span class="grow1">
					<span class="ltl">
						<span class="mp-sub mp-w6">{line.title}</span>{#if line.chip}<Chip chip={line.chip} />{/if}
					</span>
					<span class="mp-foot mp-ink2"><BudgetSaid parts={line.sub} /></span>
				</span>
				<span class="fig" use:moved={line.fig.amount}><Amount fig={line.fig} /></span>
				<ChevronRight class="lc chv" aria-hidden="true" />
			</button>
			{#if line.audit}
				{@const audit = line.audit}
				<div class="pk-aud">
					<span>{mask(audit.text)}</span>
					{#if audit.undo}
						<button
							type="button"
							class="mp-btn mp-btn-plain mp-btn-small"
							aria-label="Undo: {mask(audit.text.replace(/^Audit · /, ''))}"
							onclick={() => {
								onUndo(audit);
							}}
						>
							Undo
						</button>
					{/if}
				</div>
			{/if}
		{/each}
		<div class="lgl tot">
			<span class="grow1">
				<span class="mp-hl">{ledger.total.title}</span>
				<span class="mp-foot mp-ink2"><BudgetSaid parts={ledger.total.sub} /></span>
			</span>
			<span class="fig" use:moved={ledger.total.fig.amount}>
				<CountUp fig={ledger.total.fig} {count} pace={BRISK} hold="end" />
			</span>
		</div>
	</div>
	{#if undoError}<p class="mp-foot bud-err" role="alert">Not undone: {undoError}</p>{/if}
	{#if ledger.note}<p class="mp-foot mp-ink2 pp lnote">{ledger.note}</p>{/if}
	<div class="kvs">
		{#each ledger.facts as fact (fact.label)}
			<div class="kt">
				<span class="mp-foot mp-ink2">{fact.label}</span><span class="mp-sub mp-w6">{fact.value}</span>
			</div>
		{/each}
	</div>
	<span class="sr-only">{open ? 'Open month' : 'Closed month'}</span>
</section>
