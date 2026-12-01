<script lang="ts">
	// This month's cash flow (MA-95; board MA-95 a 1a, the month in one bar): what is left over so far, one stacked bar
	// that splits the take-home into spending, the EMIs, the SIP and what is left, a row for each with its share, and the
	// words under them. The whole card is one link to Budget: nothing is added or edited here, only by an admin, there
	// or in the chat. On the first day of a month the plan stands in outline until money moves. The bar grows from the
	// left on arrival; under Reduce Motion it lands at once. With Hide amounts on every amount is the mask; the shares
	// and the bar stay.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { CashFlow } from '#lib/wealth/overview.ts';
	import { figText, footText, spokenText } from './text.ts';
	import Words from './Words.svelte';
	import '../charts/charts.css';
	import './cards.css';

	let { flow }: { flow: CashFlow } = $props();
	const privacy = usePrivacy();
	const planned = $derived(flow.state === 'first-day');
</script>

<a
	class="mp-card cpad cf"
	href={resolve(flow.href)}
	aria-label={spokenText(flow.aria, privacy.on)}
	data-testid={TestIDs.homeCashFlow}
>
	<div class="ctl">
		<h2 class="mp-hl ttl">{flow.title}</h2>
		<span class="cf-go">Budget<ChevronRight class="cf-chv" aria-hidden="true" /></span>
	</div>
	{#if flow.state === 'no-budget'}
		<div class="hc-msg" role="status">
			<span class="mp-icontile mp-neutral" aria-hidden="true"><MessageCircle class="lc lc-s" /></span>
			<div class="hc-msgt">
				<span class="mp-sub mp-w6">No budget yet</span>
				<span class="mp-foot mp-ink2">
					Once an admin tells MyPaisa in the chat what comes in each month, this card shows what came in, what went out
					and what is left. Nothing is added here.
				</span>
			</div>
		</div>
	{:else}
		<div class="cf-head">
			<span class="hc-sw k-left" class:pl={planned}></span>
			<div class="cf-headt">
				{#if flow.left}<span class="mp-num-l mp-num">{figText(flow.left, privacy.on)}</span>{/if}
				<span class="mp-sub mp-ink2">{flow.leftLine}</span>
				{#if flow.verdict}
					<span
						class="mp-foot"
						class:mp-w6={flow.verdict.tone !== 'plain'}
						class:mp-up={flow.verdict.tone === 'up'}
						class:cf-dn={flow.verdict.tone === 'down'}
						class:mp-ink2={flow.verdict.tone === 'plain'}
					>
						<Words parts={flow.verdict.said} />
					</span>
				{/if}
			</div>
		</div>
		<div class="cf-barw">
			<div class="stk cf-bar" role="img" aria-label={flow.barAria}>
				{#each flow.bar as seg, i (seg.key)}
					<span class="k-{seg.key}" class:pl={planned} style:flex-grow={seg.share} style:--i={i}></span>
				{/each}
			</div>
			<div class="cf-ax mp-foot mp-ink2">
				<span>{flow.axis}</span>
				{#if flow.total}<span class="mp-num mp-w6 cf-axv">{figText(flow.total, privacy.on)}</span>{/if}
			</div>
		</div>
		<div class="hc-rows">
			{#each flow.rows as row (row.key)}
				<div class="hc-row hc-none">
					<span class="hc-sw k-{row.key}" class:pl={planned}></span>
					<span class="hc-rn">
						<span class="mp-sub mp-w6">{row.label}</span>
						<span class="mp-foot mp-ink2"><Words parts={row.note} /></span>
					</span>
					<span class="hc-rv">
						<span class="mp-sub mp-w6 mp-num">{figText(row.fig, privacy.on)}</span>
						<span class="mp-foot mp-ink2 mp-num">{row.share}</span>
					</span>
				</div>
			{/each}
		</div>
		<p class="mp-foot mp-ink2 pp" class:cf-last={planned}>{footText(flow, privacy.on)}</p>
	{/if}
</a>
