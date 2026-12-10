<script lang="ts">
	// Alerts (MA-137, MA-145; Web v4 · Admin center 1a): what fired, newest first, with Replay for failed work; where
	// alerts go; quiet hours, the cooldown and the digest; the queues' tries and backoff; and the alert address, read
	// only. Replay and every change here ask for a fresh sign-in, made for that change, and write an audit row.
	// MA-381 (option a): the newest alert and any that asks something of the admin stay open; every other one is one
	// line, opened in the page on request.
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { tick } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Bell from '@lucide/svelte/icons/bell';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Info from '@lucide/svelte/icons/info';
	import Layers from '@lucide/svelte/icons/layers';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Server from '@lucide/svelte/icons/server';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Timer from '@lucide/svelte/icons/timer';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import {
		adminKeys,
		alertsQuery,
		spendQuery,
		type AdminAccess,
		type AlertItem,
		type Outcome
	} from '#lib/api/admin.ts';
	import { alertOpen } from '#lib/components/audit/fold.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import AdminHead from './AdminHead.svelte';
	import AwsCapDialog from './AwsCapDialog.svelte';
	import CeilingDialog from './CeilingDialog.svelte';
	import { useAdmin } from './context.ts';
	import Kvs from './Kvs.svelte';
	import { useNotice } from './notice.svelte.ts';
	import PageState from './PageState.svelte';
	import ReplayDialog from './ReplayDialog.svelte';
	import RoutingDialog from './RoutingDialog.svelte';
	import RoutingMatrix from './RoutingMatrix.svelte';

	let { access }: { access: AdminAccess } = $props();

	const kit = useAdmin();
	const notice = useNotice();
	const queries = useQueryClient();
	const alerts = createQuery(() => ({
		...alertsQuery(kit.source),
		refetchInterval: (q: { state: { status: string } }) => (q.state.status === 'error' ? 30_000 : false)
	}));
	// The ceiling and the cap can be moved from the alert that names them.
	const spend = createQuery(() => spendQuery(kit.source));

	let replaying = $state<AlertItem | undefined>();
	let open = $state<'routing' | 'ceiling' | 'aws-cap' | undefined>();

	function done(outcome: Outcome) {
		replaying = undefined;
		open = undefined;
		notice.tell(outcome);
		void queries.invalidateQueries({ queryKey: adminKeys.all });
	}
	const close = () => {
		replaying = undefined;
		open = undefined;
	};
	/** The alerts the admin opened from their one line. */
	const unfolded = new SvelteMap<string, boolean>();
	async function unfold(id: string) {
		unfolded.set(id, true);
		await tick();
		document.getElementById(`ad-alrt-${id}`)?.focus();
	}
	const TONE = { add: 'ad-add', pause: 'ad-pause', neutral: 'ad-neutral', alert: 'ad-alert' } as const;
	const CHIP = { add: 'mp-add', pause: 'mp-pause', neutral: 'mp-neutral', alert: 'mp-alertchip' } as const;
</script>

{#snippet tile(it: AlertItem)}
	<span class="ad-tile {TONE[it.tone]}">
		{#if it.icon === 'inbox'}<Inbox class="lc" aria-hidden="true" />{:else if it.icon === 'done'}<CircleCheck
				class="lc"
				aria-hidden="true"
			/>{:else if it.icon === 'gauge'}<Gauge class="lc" aria-hidden="true" />{:else if it.icon === 'server'}<Server
				class="lc"
				aria-hidden="true"
			/>{:else}<TrendingUp class="lc" aria-hidden="true" />{/if}
	</span>
{/snippet}

<AdminHead {access} on="alerts" />

{#if alerts.isError}
	<PageState state="failed" onretry={() => void alerts.refetch()} />
{:else if !alerts.data}
	<PageState state="loading" page="alerts" />
{:else}
	{@const d = alerts.data}
	<div class="mp-cols">
		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-alerts">
				<div class="ctl">
					<h2 id="ad-alerts" class="mp-hl ad-h2">Alerts</h2>
					<span class="mp-foot mp-ink2">{d.head}</span>
				</div>
				{#if d.empty}
					<div class="ad-okmsg">
						<span class="ad-tile ad-add"><CircleCheck class="lc" aria-hidden="true" /></span>
						<div class="f1">
							<div class="mp-hl">Nothing needs you</div>
							<p class="mp-foot mp-ink2 pp">
								No alerts in the last 7 days, and every queue is empty. When one fires it is here, in the admins’ chat
								and by push, as Where alerts go says.
							</p>
						</div>
					</div>
				{/if}
				{#each d.items as it, i (it.id)}
					{#if !(unfolded.get(it.id) ?? alertOpen(i, it.action !== undefined))}
						<button
							type="button"
							class="ad-alrt ad-alrt-fold"
							aria-expanded="false"
							data-testid={TestIDs.foldAlert}
							onclick={() => void unfold(it.id)}
						>
							{@render tile(it)}
							<span class="f1">
								<span class="mp-sub mp-w6">{it.title}</span>
								<span class="mp-foot mp-ink2">{it.sub}</span>
							</span>
							<span class="mp-chip chip-s {CHIP[it.tone]}">{it.chip}</span>
							<ChevronDown class="lc chv" aria-hidden="true" />
						</button>
					{:else}
						<article class="ad-alrt" id="ad-alrt-{it.id}" tabindex="-1" aria-label={it.title}>
							<div class="ad-alrt-h">
								{@render tile(it)}
								<div class="f1">
									<div class="ad-alrt-t">
										<h3 class="mp-hl ad-h2">{it.title}</h3>
										<span class="mp-chip chip-s {CHIP[it.tone]}">{it.chip}</span>
									</div>
									<div class="mp-foot mp-ink2">{it.sub}</div>
								</div>
							</div>
							{#if it.facts.length}<Kvs rows={it.facts} />{/if}
							{#if it.results}
								<div>
									{#each it.results as r (r.name)}
										<div class="ad-okrow">
											{#if r.ok}<CircleCheck class="lc up" aria-hidden="true" />{:else}<CircleX
													class="lc al"
													aria-hidden="true"
												/>{/if}<span><b>{r.name}</b> {r.words}</span>
										</div>
									{/each}
								</div>
							{/if}
							{#if it.effect}
								<div class="ad-effect" class:info={it.effect.info}>
									{#if it.effect.info}<Info class="lc" aria-hidden="true" />{:else}<CircleCheck
											class="lc"
											aria-hidden="true"
										/>{/if}<span>{it.effect.words}</span>
								</div>
							{/if}
							{#if it.sent}<p class="ad-sent pp">{it.sent}</p>{/if}
							{#if it.action?.kind === 'replay'}
								<div class="ad-act">
									<button
										type="button"
										class="mp-btn mp-btn-small mp-btn-primary ad-btn"
										onclick={() => (replaying = it)}
									>
										<RotateCcw class="lc" aria-hidden="true" />{it.action.label}
									</button>
									<span class="mp-foot mp-ink2">{it.action.note}</span>
								</div>
							{:else if it.action}
								{@const act = it.action.kind}
								<div class="ad-btnrow">
									<button
										type="button"
										class="mp-btn mp-btn-small mp-btn-tinted"
										aria-disabled={spend.data ? undefined : true}
										onclick={() => (open = act === 'ceiling' ? 'ceiling' : 'aws-cap')}
									>
										<Gauge class="lc" aria-hidden="true" />{it.action.label}
									</button>
								</div>
							{/if}
						</article>
					{/if}
				{/each}
				{#if d.note}<p class="ad-note">{d.note}</p>{/if}
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-routes">
				<div class="ctl">
					<h2 id="ad-routes" class="mp-hl ad-h2">Where alerts go</h2>
					<span class="mp-foot mp-ink2">each kind, to each channel</span>
				</div>
				<RoutingMatrix routes={d.routes} />
				<div class="ad-swrow">
					<div class="rtx">
						<div class="mp-sub mp-w6">Include holding values in email</div>
						<div class="mp-foot mp-ink2">
							{d.holdingValues
								? 'On: a holding alert’s email says the holding’s value.'
								: 'Off: an email says what happened and links to MyPaisa, never a holding’s value.'}
						</div>
					</div>
					<span
						class="mp-switch"
						class:on={d.holdingValues}
						role="img"
						aria-label="Include holding values in email: {d.holdingValues ? 'on' : 'off'}"
					>
						<span class="mp-switch-k"></span>
					</span>
				</div>
				<p class="ad-note">
					Critical alerts arrive time-sensitive, with sound, and may break quiet hours; the rest arrive quietly. No
					amount on a lock screen.
				</p>
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'routing')}>
						<Bell class="lc" aria-hidden="true" />Change the routing
					</button>
				</div>
			</section>
		</div>

		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-quiet">
				<div class="ctl"><h2 id="ad-quiet" class="mp-hl ad-h2">Quiet hours, cooldown and the digest</h2></div>
				<Kvs rows={d.quiet} />
				<!-- Its dialog is not drawn on the picked board yet: the button waits for it -->
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" aria-disabled="true">
						<Timer class="lc" aria-hidden="true" />Change them
					</button>
				</div>
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-queues">
				<div class="ctl">
					<h2 id="ad-queues" class="mp-hl ad-h2">Queues: tries and backoff</h2>
					<span class="mp-foot mp-ink2">prod</span>
				</div>
				<div>
					{#each d.queues as q (q.queue)}
						<div class="ad-qrow">
							<div>
								<div class="mp-sub mp-w6">{q.name}</div>
								<div class="ad-qn">{q.queue}</div>
								<div class="mp-foot mp-ink2">{q.words}</div>
							</div>
							<span class="mp-chip chip-s {q.waiting ? 'mp-pause' : 'mp-neutral'}">{q.waiting} waiting</span>
						</div>
					{/each}
				</div>
				<!-- Its dialog is not drawn on the picked board yet: the button waits for it -->
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" aria-disabled="true">
						<Layers class="lc" aria-hidden="true" />Change the tries
					</button>
				</div>
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-email">
				<div class="ctl">
					<h2 id="ad-email" class="mp-hl ad-h2">Email</h2>
					<span class="mp-chip chip-s mp-add">Confirmed</span>
				</div>
				<Kvs rows={d.email} />
			</section>
		</div>
	</div>
	<p class="ad-footline">
		<ShieldCheck class="lc" aria-hidden="true" /><span>
			Replay and every change here ask for a fresh sign-in, made for that change, and write an audit row.
		</span>
	</p>

	{#if replaying}<ReplayDialog alert={replaying} onclose={close} ondone={done} />{/if}
	{#if open === 'routing'}<RoutingDialog alerts={d} onclose={close} ondone={done} />{/if}
	{#if open === 'ceiling' && spend.data}<CeilingDialog spend={spend.data.claude} onclose={close} ondone={done} />{/if}
	{#if open === 'aws-cap' && spend.data}<AwsCapDialog aws={spend.data.aws} onclose={close} ondone={done} />{/if}
{/if}
