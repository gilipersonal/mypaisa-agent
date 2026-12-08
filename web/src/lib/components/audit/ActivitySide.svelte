<script lang="ts">
	// Activity with no run chosen (MA-184, 1a; ARCHITECTURE 8.3): the Claude spend against its ceiling and AWS against
	// its cap, the scheduled jobs, then the price of each holding that has a market price, with the session it is from.
	// Current and Stale are words with a sign, never a colour alone. Hide amounts masks the spend. The jobs and the prices
	// show eight (five on a phone), then the rest as one line and "Show all", in the page's own flow (MA-381).
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import type { Activity } from '#lib/api/audit.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { counted } from '#lib/stub/audit.ts';
	import Fig from './Fig.svelte';
	import MoreLine from './MoreLine.svelte';
	import { capped, moreWords } from './fold.ts';
	import { figure } from './view.ts';

	let { activity, cap }: { activity: Activity; cap: number } = $props();
	const privacy = usePrivacy();
	let allJobs = $state(false);
	let allPrices = $state(false);
	const jobs = $derived(capped(activity.jobs, cap, allJobs));
	const prices = $derived(capped(activity.prices, cap, allPrices));
	const s = $derived(activity.spend);
	const TICKS = [70, 85, 95] as const;
	const spendLabel = $derived(
		privacy.on
			? `Claude this cycle: hidden; steps at 70, 85 and 95%`
			: `${figure(s.used)} of the ${figure(s.ceiling)} ceiling, ${String(Math.round(s.percent))}%; steps at 70, 85 and 95%`
	);
</script>

<div class="mp-card cpad au-spend">
	<div class="ctl">
		<h2 class="mp-hl au-ttl">Claude this cycle</h2>
		<span class="mp-foot mp-ink2">{s.renews}</span>
	</div>
	<div class="au-spfig">
		<span class="mp-num-l"><Fig m={s.used} /></span><span class="mp-sub mp-ink2">
			of the <Fig m={s.ceiling} /> ceiling · {Math.round(s.percent)}%
		</span>
	</div>
	<div class="au-mwrap">
		<div class="au-meter mp-track" role="img" aria-label={spendLabel}>
			<span class="au-mfill" style:width={`${String(s.percent)}%`}></span>
		</div>
		{#each TICKS as t (t)}<i class="au-tick" style:left={`${String(t)}%`}></i>{/each}
	</div>
	<div class="au-ticks" aria-hidden="true">
		{#each TICKS as t (t)}<span style:left={`${String(t)}%`}>{t}%</span>{/each}
	</div>
	<span class="mp-foot mp-ink2"><b>{s.step}</b>{s.stepNote}</span>
	<div class="mp-hr"></div>
	<div class="au-shd">
		<span class="mp-sub">AWS and others</span><span class="mp-sub mp-w6">
			<Fig m={s.aws.used} /> of <Fig m={s.aws.cap} /> · {s.aws.percent}%
		</span>
	</div>
	<div
		class="au-meter thin mp-track"
		role="img"
		aria-label={privacy.on
			? 'AWS and others: hidden'
			: `AWS and others: ${figure(s.aws.used)} of their ${figure(s.aws.cap)} cap, ${String(s.aws.percent)}%`}
	>
		<span class="au-mfill" style:width={`${String(s.aws.percent)}%`}></span>
	</div>
</div>

<div class="mp-card cpad">
	<div class="ctl">
		<h2 class="mp-hl au-ttl">Scheduled jobs</h2>
		<span class="mp-foot mp-ink2">{activity.jobsNote}</span>
	</div>
	<div class="au-jobs">
		{#each jobs.shown as j (j.name)}
			<div class="au-jrow">
				<span class="mp-sub mp-w6">{j.name}</span><span class="mp-foot mp-ink2 tr">{j.next}</span><span
					class="mp-foot mp-ink2 au-jl"
				>
					{j.last}
				</span>
			</div>
		{/each}
	</div>
	{#if activity.jobs.length > cap}
		{@const all = counted(activity.jobs.length, 'job')}
		<MoreLine
			cls="au-moreline au-moreline-in"
			words={moreWords(jobs.rest, all)}
			all={`Show all ${all}`}
			expanded={allJobs}
			of="Scheduled jobs"
			onToggle={() => (allJobs = !allJobs)}
		/>
	{/if}
</div>

<div class="mp-card cpad">
	<div class="ctl">
		<h2 class="mp-hl au-ttl">Prices, holding by holding</h2>
		<span class="mp-foot mp-ink2">{activity.pricesHead}</span>
	</div>
	{#if activity.prices.length}
		<div class="au-jobs">
			{#each prices.shown as p (p.name)}
				<div class="au-jrow">
					<span class="mp-sub mp-w6">{p.name}</span>
					{#if p.stale}
						<span class="mp-chip chip-s au-stale"><Clock class="lc" aria-hidden="true" />Stale</span>
					{:else}
						<span class="mp-chip chip-s mp-neutral au-how"><CircleCheck class="lc" aria-hidden="true" />Current</span>
					{/if}
					<span class="mp-foot mp-ink2">{p.where}</span><span class="mp-foot mp-ink2 tr">{p.when}</span>
				</div>
			{/each}
		</div>
		{#if activity.prices.length > cap}
			{@const all = counted(activity.prices.length, 'price')}
			<MoreLine
				cls="au-moreline au-moreline-in"
				words={moreWords(prices.rest, all)}
				all={`Show all ${all}`}
				expanded={allPrices}
				of="Prices, holding by holding"
				onToggle={() => (allPrices = !allPrices)}
			/>
		{/if}
	{/if}
	<div class="au-pnotes">
		{#each activity.pricesNote as n (n)}
			{@const [before, after] = n.split('{stale}')}
			<p class="mp-foot mp-ink2 pp">
				{before}{#if after !== undefined}<span class="mp-chip chip-s au-stale au-inl">
						<Clock class="lc" aria-hidden="true" />Stale
					</span>{after}{/if}
			</p>
		{/each}
	</div>
</div>
