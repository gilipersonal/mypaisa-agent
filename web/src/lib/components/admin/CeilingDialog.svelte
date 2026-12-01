<script lang="ts">
	// Move the prod ceiling (MA-116; Web v4 · Admin center 1a section 3): the figure typed, or stepped by $10, between
	// the $10 floor and prod's hard limit; the before and after, the step it puts MyPaisa on and the steps at the new
	// value, all before the check. A refused value never reaches the check. Past the credit the check stays off until
	// the yes is ticked; below what is spent, Claude stops at once, said plainly. With Hide amounts on every dollar is
	// masked, the figure included, and one line says how to see them.
	import { untrack } from 'svelte';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Info from '@lucide/svelte/icons/info';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import OctagonX from '@lucide/svelte/icons/octagon-x';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { ClaudeSpend, Outcome } from '#lib/api/admin.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import AdminDialog from './AdminDialog.svelte';
	import BeforeAfter from './BeforeAfter.svelte';
	import Cons from './Cons.svelte';
	import Money from './Money.svelte';
	import { usd } from './rich.ts';
	import SecondCheck from './SecondCheck.svelte';
	import { ceilingPreview, inPounds } from './spend.ts';
	import Stepper from './Stepper.svelte';
	import Words from './Words.svelte';

	let { spend, onclose, ondone }: { spend: ClaudeSpend; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	const privacy = usePrivacy();
	const current = untrack(() => Number(spend.ceiling));
	let value = $state(current);
	let yes = $state(false);
	const p = $derived(ceilingPreview(value, spend, privacy.on, yes));
	const uid = $props.id();
</script>

<AdminDialog title="Move the prod ceiling" icon={Gauge} {onclose}>
	<Stepper
		bind:value
		sign="$"
		label="The prod ceiling, in dollars"
		sub={privacy.on
			? 'typed · from the ceiling now'
			: `typed · from $${String(current)}, about £${String(inPounds(value, spend))}`}
		state={p.state}
	/>
	{#if p.refusal}
		<div class="ad-errl" role="alert">
			<OctagonX class="lc" aria-hidden="true" /><span><Words words={p.refusal} /></span>
		</div>
	{/if}
	{#if !privacy.on && (p.state !== 'ok' || (p.pastCredit === 0 && !p.stops))}
		<p class="mp-foot mp-ink2 pp">
			From ${spend.floor} to ${spend.hard}, prod’s hard limit in the Claude Console.
		</p>
	{/if}
	{#if p.wayRound}
		<div class="ad-warn">
			<span class="wt"><Info class="lc" aria-hidden="true" />To go past <Money amt={usd(Number(spend.hard))} /></span>
			<ol>
				{#each p.wayRound as w, i (i)}<li><Words words={w} /></li>{/each}
			</ol>
		</div>
	{/if}
	{#if p.state === 'ok'}
		<BeforeAfter was={[usd(current), ' ceiling']} now={[usd(value), ' ceiling']} />
		{#if privacy.on}
			<div class="ad-okl">
				<EyeOff class="lc" aria-hidden="true" /><span>
					Amounts are hidden, so the steps show as shares. Turn Hide amounts off in the head to see the figures.
				</span>
			</div>
		{/if}
		{#if p.pastWords}
			<div class="ad-warn">
				<span class="wt">
					<TriangleAlert class="lc" aria-hidden="true" />Past the <Money amt={usd(Number(spend.credit))} /> credit
				</span>
				<span><Words words={p.pastWords} /></span>
			</div>
		{/if}
		{#if p.yes}
			<label class="ad-ckrow" class:on={yes} for="{uid}-yes">
				<input id="{uid}-yes" type="checkbox" bind:checked={yes} />
				<span class="rtx">
					<span class="mp-sub mp-w6">{p.yes.title}</span><span class="mp-foot mp-ink2">
						<Words words={p.yes.sub} />
					</span>
				</span>
			</label>
		{/if}
		{#if p.stops}
			<div class="ad-warn">
				<span class="wt"><OctagonX class="lc" aria-hidden="true" />Claude stops at once</span>
				<span><Words words={p.stops} /></span>
			</div>
			<Cons
				items={[
					{ icon: CircleCheck, words: p.cons[0] ?? [] },
					{ icon: MessageCircle, words: p.cons[1] ?? [] }
				]}
			/>
		{:else}
			<Cons items={p.cons.map((w, i) => ({ icon: i === 0 ? Gauge : CalendarIcon, words: w }))} />
		{/if}
		{#if p.ladder.length}
			<div class="ad-lad sm">
				{#each p.ladder as r (r.percent)}
					<div>
						<span class="p">{r.percent}%</span>
						<div><div class="mp-sub mp-w6">{r.title}</div></div>
						{#if r.now}<span class="now">Now</span>{:else}<span class="at"><Money amt={usd(r.usd)} /></span>{/if}
					</div>
				{/each}
			</div>
		{/if}
	{/if}
	<SecondCheck
		what={p.what}
		action={p.off ? undefined : { kind: 'ceiling', usd: value, pastCredit: yes }}
		off={p.off}
		{ondone}
	/>
</AdminDialog>
