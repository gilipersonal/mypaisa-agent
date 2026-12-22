<script lang="ts">
	// How one XIRR is worked out. A return from payments, and the default in its place, reads in steps and then payment by
	// payment (MA-462, option 1a: `XirrSteps`). A pension's shows its intro, its dated valuations with their years and the
	// engine's solve (MA-217, 2c; board Web v4 · Assets and debts 1a, t4, 24 to 28). Then the footnote, and an admin's
	// offer (it opens the chat, never a form) or, for a member who is not one, who adds what is missing. A return over several accounts (MA-459) shows its two parts instead, solved and assumed, and the sum that
	// joins them. Every word and figure is the document's; with amounts hidden each amount hides and the rates stay.
	import type { Snippet } from 'svelte';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { XirrWorking } from '#lib/wealth/records.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import RecIcon from './RecIcon.svelte';
	import Words from './Words.svelte';
	import XirrSteps from './XirrSteps.svelte';

	let {
		working,
		close,
		onOffer
	}: {
		working: XirrWorking;
		/** The popover's or the sheet's close button, beside the title. */
		close?: Snippet;
		/** The offer: the chip closes, then the chat opens on the record with `ask`. */
		onOffer: (ask: string) => void;
	} = $props();

	const last = $derived(working.rows.length - 1);
	/** The solve's lines, or the rule the figure followed (a default, or a flow set that cannot be solved). */
	const solved = $derived(working.solve[0]?.startsWith('solve') ?? false);
</script>

<div class="xw" data-testid={TestIDs.xirrWorking}>
	<div class="xw-h">
		<h2 class="mp-hl m-0">{working.title}</h2>
		{@render close?.()}
	</div>
	{#if working.intro}<p class="mp-sub pp">{working.intro}</p>{/if}
	<XirrSteps {working} />
	{#if working.heads && working.rows.length > 0}
		<div class="tb4 xw-tb" role="table" aria-label={working.heads[0]}>
			<div role="row" class="contents">
				<span role="columnheader" class="th4">{working.heads[0]}</span>
				<span role="columnheader" class="th4 r">{working.heads[1]}</span>
				<span role="columnheader" class="th4 r">{working.heads[2]}</span>
			</div>
			{#each working.rows as r, k (k)}
				<div role="row" class="contents">
					<span role="cell" class="td4" class:w6={r.strong} class:last={k === last}>{r.label}</span>
					<span role="cell" class="td4 r" class:w6={r.strong} class:last={k === last}>
						{#if r.fig}<Money fig={r.fig} />{:else if r.text}<Words text={r.text} />{/if}
					</span>
					<span role="cell" class="td4 r s" class:w6={r.strong} class:last={k === last}>{r.years}</span>
				</div>
			{/each}
		</div>
	{/if}
	{#if working.parts}
		<div class="iv-mix">
			{#each working.parts as p (p.label)}
				<div>
					<span class="mp-sub mp-w6">{p.label}</span>
					<span class="mp-sub mp-w6 nowrap"><Money fig={p.fig} /> · {p.shareText}</span>
					<span class="mp-foot mp-ink2"><Words text={p.note} /></span>
				</div>
			{/each}
		</div>
	{/if}
	{#if working.sum}
		<p class="code4 xw-code iv-sumc" role="note" aria-label="The sum"><Bits bits={working.sum} /></p>
	{/if}
	{#if working.solve.length > 0}<pre
			class="code4 xw-code"
			aria-label={solved ? 'The engine’s solve' : 'How the figure was chosen'}>{#each working.solve as line, k (k)}<span
					><Words text={line} /></span
				>{/each}</pre>{/if}
	{#if working.note}
		<p class="ftn mp-foot mp-ink2 pp"><RecIcon name="square-function" small /><span>{working.note}</span></p>
	{/if}
	{#if working.offer}
		{@const offer = working.offer}
		<div class="xw-offer">
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				title="Opens the chat"
				data-testid={TestIDs.xirrOffer}
				onclick={() => {
					onOffer(offer.ask);
				}}
			>
				<MessageCircle class="lc" aria-hidden="true" />{offer.label}
			</button>
			<p class="mp-foot mp-ink2 pp">{offer.note}</p>
		</div>
	{:else if working.lock}
		<p class="mp-foot mp-ink2 pp xw-lock">{working.lock}</p>
	{/if}
</div>
