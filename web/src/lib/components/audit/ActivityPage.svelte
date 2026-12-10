<script lang="ts">
	// Activity (MA-184, picked 1a; MA-196): the same split as Audit. Today's runs on the left, as the day went, eight of
	// them and then "Show all" (MA-381, option a); on the right, in the page's own flow, the chosen run, or with none
	// chosen the Claude spend, the scheduled jobs and the prices. Under a page of 900
	// px the runs are the page, the spend and the jobs follow them, and a run is pushed as its own page. Each run shows
	// what set it off, its tools, what it changed and what it cost; another member's words never show.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { DropdownMenu } from 'bits-ui';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Bell from '@lucide/svelte/icons/bell';
	import { NotYours, activityQuery, runQuery } from '#lib/api/audit.ts';
	import { overviewQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import ActivitySide from './ActivitySide.svelte';
	import DetailSkeleton from './DetailSkeleton.svelte';
	import Failed from './Failed.svelte';
	import ListSkeleton from './ListSkeleton.svelte';
	import NotYoursCard from './NotYoursCard.svelte';
	import Outcome from './Outcome.svelte';
	import RunDetail from './RunDetail.svelte';
	import RunRows from './RunRows.svelte';
	import { useAudit } from './context.ts';
	import { capOf } from './fold.ts';
	import { PageWidth } from './page-width.svelte.ts';
	import { present } from './view.ts';
	import '#lib/styles/audit.css';

	const source = useAudit();
	const wealth = useWealth();
	const choice = useHeaderChoice();
	const width = new PageWidth(window.innerWidth);
	onMount(() => width.follow(document.getElementById('main')));

	const mine = $derived(page.url.searchParams.get('mine') === '1');
	const runId = $derived(present(page.url.searchParams.get('run')));
	const split = $derived(width.split);
	const cap = $derived(capOf(width.width));
	const solo = $derived(!split && runId !== null);

	const overview = createQuery(() => ({
		...overviewQuery(wealth, choice.view, choice.currency),
		placeholderData: keepPreviousData
	}));
	const activity = createQuery(() => ({ ...activityQuery(source, mine), placeholderData: keepPreviousData }));
	const run = createQuery(() => ({ ...runQuery(source, runId ?? ''), enabled: runId !== null }));

	function href(next: { mine: boolean; run: string | null }) {
		const parts = [...(next.mine ? ['mine=1'] : []), ...(next.run ? [`run=${encodeURIComponent(next.run)}`] : [])];
		const s = parts.join('&');
		return s ? resolve(`/activity?${s}`) : resolve('/activity');
	}

	function choose(id: string) {
		void goto(href({ mine, run: id }), { replace: split, reset: !split });
	}

	function setMine(m: boolean) {
		void goto(href({ mine: m, run: null }), { replace: true, reset: false });
	}
</script>

{#snippet day()}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger class="vpill au-flt" aria-label="Day: Today. Change it">
			<span class="au-fl">Day</span><span>{activity.data?.day ?? 'Today'}</span><ChevronDown
				class="lc chv"
				aria-hidden="true"
			/>
		</DropdownMenu.Trigger>
		<DropdownMenu.Portal>
			<DropdownMenu.Content class="mp vpop au-pop" align="start" sideOffset={8} aria-label="Day">
				<div class="vm-h" aria-hidden="true">The day’s runs</div>
				<DropdownMenu.RadioGroup value="today">
					<DropdownMenu.RadioItem class="vm-i" value="today">
						<span class="vm-b">
							<span class="vm-t">Today</span><span class="vm-s">{activity.data?.date ?? ''}</span>
						</span>
						<Check class="lc chk" aria-hidden="true" />
					</DropdownMenu.RadioItem>
				</DropdownMenu.RadioGroup>
				<div class="vm-f">An earlier run opens from its row in Audit. A run’s record is kept for 90 days.</div>
			</DropdownMenu.Content>
		</DropdownMenu.Portal>
	</DropdownMenu.Root>
{/snippet}

<div class="mp-pagepad au" class:au-solo={solo}>
	{#if solo}
		<header class="mp-pagehead au-solohead">
			<div class="ttlwrap">
				<a class="au-crumb" href={href({ mine, run: null })}><ChevronLeft class="lc" aria-hidden="true" />Activity</a>
				<h1 id="page-title" class="au-solo-t">{run.data?.heading ?? 'A run'}</h1>
				<p class="mp-foot mp-ink2 pp">{run.data?.about ?? ' '}</p>
			</div>
			<HeaderControls views={overview.data?.views} rate={overview.data?.hero.rate} ask={PAGE_ASKS.activity} />
		</header>
		<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
		<PauseBanner />
		<div class="au-solobody">
			{#if run.data}
				<RunDetail run={run.data} solo />
			{:else if run.error instanceof NotYours}
				<NotYoursCard what="run" back={{ label: 'Back to the runs', href: href({ mine, run: null }) }} />
			{:else if run.error}
				<Failed
					title="This run could not be loaded"
					text="Your records are safe. Nothing was changed."
					onRetry={() => void run.refetch()}
				/>
			{:else}
				<DetailSkeleton />
			{/if}
		</div>
	{:else}
		<header class="mp-pagehead">
			<div class="ttlwrap">
				<h1 id="page-title" class="mp-large">Activity</h1>
				<p class="mp-foot mp-ink2 pp">{activity.data?.sub ?? 'What MyPaisa did today'}</p>
			</div>
			<HeaderControls views={overview.data?.views} rate={overview.data?.hero.rate} ask={PAGE_ASKS.activity} />
		</header>
		<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
		<PauseBanner />
		{#if activity.error && !activity.data}
			<Failed
				title="Activity could not be loaded"
				text="Your records are safe. Nothing was changed."
				onRetry={() => void activity.refetch()}
			/>
		{:else}
			<div class="au-abar au-act">
				<div class="mp-seg au-seg wide" role="group" aria-label="Whose runs">
					<button
						type="button"
						class="mp-seg-i"
						class:on={!mine}
						aria-pressed={!mine}
						onclick={() => {
							setMine(false);
						}}
					>
						Everyone’s runs
					</button>
					<button
						type="button"
						class="mp-seg-i"
						class:on={mine}
						aria-pressed={mine}
						onclick={() => {
							setMine(true);
						}}
					>
						Mine
					</button>
				</div>
				<div class="au-frow">{@render day()}</div>
				<span class="au-cnt">
					{#if activity.data}{activity.data.count}{:else}<span class="mp-skel au-skl-t" aria-hidden="true"></span>{/if}
				</span>
			</div>
			<div class="mp-cols au-cols" class:au-split={split}>
				<div class="mp-col au-listcol">
					{#if activity.data}
						<RunRows
							runs={activity.data.runs}
							head={activity.data.listHead}
							chosen={runId}
							{split}
							{cap}
							onChoose={choose}
						/>
						{#if activity.data.alarms.length}
							<div class="mp-card cpad">
								<div class="ctl">
									<h2 class="mp-hl au-ttl">Alarms</h2>
									<span class="mp-foot mp-ink2">{activity.data.jobsNote}</span>
								</div>
								{#each activity.data.alarms as a (a.title)}
									<div class="au-alarm">
										<span class="mp-icontile mp-neutral" aria-hidden="true"><Bell class="lc lc-s" /></span>
										<span class="au-mn">
											<span class="mp-sub mp-w6">{a.title}</span><span class="mp-foot mp-ink2">{a.text}</span>
										</span>
										<Outcome out="Closed" />
									</div>
								{/each}
							</div>
						{/if}
						{#if !split}<ActivitySide activity={activity.data} {cap} />{/if}
					{:else}
						<ListSkeleton kind="runs" rows={8} />
					{/if}
				</div>
				{#if split}
					<div class="mp-col au-detcol">
						{#if runId === null}
							{#if activity.data}<ActivitySide activity={activity.data} {cap} />{:else}<DetailSkeleton />{/if}
						{:else if run.data}
							<RunDetail run={run.data} />
						{:else if run.error instanceof NotYours}
							<NotYoursCard what="run" back={{ label: 'Back to the runs', href: href({ mine, run: null }) }} />
						{:else if run.error}
							<Failed
								title="This run could not be loaded"
								text="Your records are safe. Nothing was changed."
								onRetry={() => void run.refetch()}
							/>
						{:else}
							<DetailSkeleton />
						{/if}
					</div>
				{/if}
			</div>
		{/if}
		<p class="sr-only" aria-live="polite">{activity.isPending ? 'Reading today’s runs…' : ''}</p>
	{/if}
</div>
