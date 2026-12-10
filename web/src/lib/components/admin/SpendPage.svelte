<script lang="ts">
	// Spend (MA-116, MA-137; Web v4 · Admin center 1a): Claude's prod ceiling with its ladder, the guards under it and
	// this cycle by member; AWS and others with its cap and steps; and what stands behind Claude's meter. Claude is in
	// dollars, as the Console bills it, with pounds beside it at $1.30; AWS in pounds, as its cap is set. Each button
	// opens its change's dialog, whose Confirm is the second check. Prod only: dev's are moved on dashboard-dev. This
	// cycle by member shows eight members (five on a phone), then the rest as one line and "Show all" (MA-381).
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { MediaQuery } from 'svelte/reactivity';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Layers from '@lucide/svelte/icons/layers';
	import Shield from '@lucide/svelte/icons/shield';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import { adminKeys, spendQuery, type AdminAccess, type Outcome } from '#lib/api/admin.ts';
	import MoreLine from '#lib/components/audit/MoreLine.svelte';
	import { OPEN_ROWS, OPEN_ROWS_PHONE, capped, moreWords } from '#lib/components/audit/fold.ts';
	import AwsCapDialog from './AwsCapDialog.svelte';
	import CeilingDialog from './CeilingDialog.svelte';
	import { useAdmin } from './context.ts';
	import GuardsDialog from './GuardsDialog.svelte';
	import AdminHead from './AdminHead.svelte';
	import HardLimitDialog from './HardLimitDialog.svelte';
	import Kvs from './Kvs.svelte';
	import Money from './Money.svelte';
	import { useNotice } from './notice.svelte.ts';
	import PageState from './PageState.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import RenewalDialog from './RenewalDialog.svelte';
	import StepsDialog from './StepsDialog.svelte';
	import Words from './Words.svelte';

	let { access }: { access: AdminAccess } = $props();

	const kit = useAdmin();
	const notice = useNotice();
	const queries = useQueryClient();
	const spend = createQuery(() => ({
		...spendQuery(kit.source),
		refetchInterval: (q: { state: { status: string } }) => (q.state.status === 'error' ? 30_000 : false)
	}));
	type Open = 'ceiling' | 'steps' | 'renewal' | 'guards' | 'aws' | 'hard' | undefined;
	let open = $state<Open>();
	let by = $state<'member' | 'feature' | 'model' | 'day'>('member');
	const phone = new MediaQuery('(max-width: 599px)', false);
	const cap = $derived(phone.current ? OPEN_ROWS_PHONE : OPEN_ROWS);
	let allMembers = $state(false);
	const membersWord = (n: number) => `${String(n)} ${n === 1 ? 'member' : 'members'}`;

	function done(outcome: Outcome) {
		open = undefined;
		notice.tell(outcome);
		void queries.invalidateQueries({ queryKey: adminKeys.all });
	}
	const close = () => {
		open = undefined;
	};
</script>

<AdminHead {access} on="spend" sub={spend.isPending ? `${access.day} · reading the meters…` : undefined} />

{#if spend.isError}
	<PageState state="failed" onretry={() => void spend.refetch()} />
{:else if !spend.data}
	<PageState state="loading" page="spend" />
{:else}
	{@const c = spend.data.claude}
	{@const a = spend.data.aws}
	<div class="mp-cols">
		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-claude">
				<div class="ctl">
					<h2 id="ad-claude" class="mp-hl ad-h2">Claude · prod</h2>
					<span class="mp-chip chip-s {c.step === 'Normal' ? 'mp-neutral' : 'mp-pause'}">{c.step}</span>
				</div>
				<div class="ad-big">
					<span class="mp-num-l" use:moved={c.spent}><Money amt={{ amount: c.spent, currency: 'USD' }} /></span>
					<span class="mp-sub mp-ink2"><Words words={c.head} /></span>
				</div>
				<div class="ad-meter">
					<div
						class="mp-track has-tick"
						role="img"
						aria-label="Claude, prod: {c.percent}% of the ceiling; steps at {c.steps.heads}, {c.steps.savers} and {c
							.steps.essentials}%"
					>
						<span class="mp-track-clip"><span class="fill" style:width="{Math.min(100, c.share)}%"></span></span>
						{#each [c.steps.heads, c.steps.savers, c.steps.essentials] as q (q)}
							<span class="ad-tick" style:left="{q}%"></span>
						{/each}
					</div>
					{#each [c.steps.heads, c.steps.savers, c.steps.essentials] as q (q)}
						<span class="ad-tlbl" style:left="{q}%" aria-hidden="true">{q}%</span>
					{/each}
				</div>
				<p class="mp-foot mp-ink2 pp"><Words words={c.line} /></p>
				<h3 class="ad-sechead">The ladder</h3>
				<div class="ad-lad">
					{#each c.ladder as r (r.at)}
						<div>
							<span class="p">{r.at}</span>
							<div>
								<div class="mp-sub mp-w6">{r.title}</div>
								<div class="mp-foot mp-ink2"><Words words={r.words} /></div>
							</div>
							{#if r.now}<span class="now">Now</span>{:else if r.amount}<span class="at">
									<Money amt={r.amount} />
								</span>{:else}<span></span>{/if}
						</div>
					{/each}
				</div>
				<p class="ad-note">Alerts are never dropped at any step: a template needs no model.</p>
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'ceiling')}>
						<Gauge class="lc" aria-hidden="true" />Move the ceiling
					</button>
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'steps')}>
						<Layers class="lc" aria-hidden="true" />Change the steps
					</button>
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'renewal')}>
						<Calendar class="lc" aria-hidden="true" />Renewal day
					</button>
				</div>
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-guards">
				<div class="ctl">
					<h2 id="ad-guards" class="mp-hl ad-h2">Guards under the ladder</h2>
					<span class="mp-foot mp-ink2">so one bad hour cannot spend a month</span>
				</div>
				<Kvs rows={c.guards} />
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'guards')}>
						<Shield class="lc" aria-hidden="true" />Change the guards
					</button>
				</div>
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-by">
				<div class="ctl">
					<h2 id="ad-by" class="mp-hl ad-h2">This cycle, by member</h2>
					<span class="mp-foot mp-ink2"><Money amt={{ amount: c.spent, currency: 'USD', cents: true }} /> in all</span>
				</div>
				<!-- Feature, Model and Day are drawn on the board but not their splits: they wait for theirs -->
				<div class="mp-seg ad-seg" role="group" aria-label="Split this cycle by">
					<button type="button" class="mp-seg-i" class:on={by === 'member'} aria-pressed={by === 'member'}>
						Member
					</button>
					<button type="button" class="mp-seg-i" aria-disabled="true">Feature</button>
					<button type="button" class="mp-seg-i" aria-disabled="true">Model</button>
					<button type="button" class="mp-seg-i" aria-disabled="true">Day</button>
				</div>
				<div class="ad-bars">
					{#each capped(c.byMember, cap, allMembers).shown as m (m.name)}
						<div>
							<div class="bh">
								<span class="mp-sub mp-w6">{m.name}</span><span class="mp-sub mp-w6"><Money amt={m.amount} /></span>
							</div>
							<div class="mp-track" role="img" aria-label="{m.name}: {m.percent}% of this cycle">
								<span style:width="{m.width}%"></span>
							</div>
							<div class="mp-foot mp-ink2">{m.percent}% · {m.words}</div>
						</div>
					{/each}
				</div>
				{#if c.byMember.length > cap}
					<MoreLine
						cls="ad-more"
						words={moreWords(c.byMember.length - cap, membersWord(c.byMember.length))}
						all={`Show all ${membersWord(c.byMember.length)}`}
						expanded={allMembers}
						of="This cycle, by member"
						onToggle={() => (allMembers = !allMembers)}
					/>
				{/if}
			</section>
		</div>

		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-aws">
				<div class="ctl">
					<h2 id="ad-aws" class="mp-hl ad-h2">AWS and others</h2>
					<span class="mp-chip chip-s {a.chip.tone === 'add' ? 'mp-add' : 'mp-pause'}">{a.chip.label}</span>
				</div>
				<div class="ad-big">
					<span class="mp-num-l" use:moved={a.spent}>
						<Money amt={{ amount: a.spent, currency: 'GBP', cents: !Number.isInteger(Number(a.spent)) }} />
					</span>
					<span class="mp-sub mp-ink2"><Words words={a.head} /></span>
				</div>
				<div class="ad-meter">
					<div
						class="mp-track has-tick"
						role="img"
						aria-label="AWS and others: {a.percent}% of the cap; steps at 50 and 80%"
					>
						<span class="mp-track-clip">
							<span class="fill" style:width="{Math.min(100, (Number(a.spent) / Number(a.cap)) * 100)}%"></span>
						</span>
						<span class="ad-tick" style:left="50%"></span><span class="ad-tick" style:left="80%"></span>
					</div>
					<span class="ad-tlbl" style:left="50%" aria-hidden="true">50%</span><span
						class="ad-tlbl"
						style:left="80%"
						aria-hidden="true"
					>
						80%
					</span>
				</div>
				<p class="mp-foot mp-ink2 pp">Read from Cost Explorer daily at 06:00. AWS’s own figures lag by up to a day.</p>
				<div class="ad-lad">
					{#each a.steps as s (s.percent)}
						<div>
							<span class="p">{s.percent}%</span>
							<div><div class="mp-sub">{s.words}</div></div>
							{#if s.now}<span class="now">Now</span>{:else}<span class="at"><Money amt={s.amount} /></span>{/if}
						</div>
					{/each}
					<div>
						<span class="p">Never</span>
						<div><div class="mp-sub">The alerts, the check-ins and the chat.</div></div>
						<span></span>
					</div>
				</div>
				<Kvs rows={a.facts} />
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'aws')}>
						<Gauge class="lc" aria-hidden="true" />Change the cap
					</button>
				</div>
			</section>

			<section class="mp-card cpad" aria-labelledby="ad-behind">
				<div class="ctl"><h2 id="ad-behind" class="mp-hl ad-h2">Behind Claude’s meter</h2></div>
				<Kvs rows={c.behind} />
				<div class="ad-btnrow">
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted" onclick={() => (open = 'hard')}>
						<Keyboard class="lc" aria-hidden="true" />Type the hard limit
					</button>
				</div>
			</section>
		</div>
	</div>
	<p class="ad-footline">
		<ShieldCheck class="lc" aria-hidden="true" /><span>
			Every change here asks for a fresh sign-in, made for that change. It takes effect at the next model call or job,
			writes an audit row and tells the admins in their chat.
		</span>
	</p>

	{#if open === 'ceiling'}<CeilingDialog spend={c} onclose={close} ondone={done} />{/if}
	{#if open === 'hard'}<HardLimitDialog spend={c} onclose={close} ondone={done} />{/if}
	{#if open === 'steps'}<StepsDialog spend={c} onclose={close} ondone={done} />{/if}
	{#if open === 'renewal'}<RenewalDialog spend={c} today={access.today} onclose={close} ondone={done} />{/if}
	{#if open === 'guards'}<GuardsDialog spend={c} onclose={close} ondone={done} />{/if}
	{#if open === 'aws'}<AwsCapDialog aws={a} onclose={close} ondone={done} />{/if}
{/if}
