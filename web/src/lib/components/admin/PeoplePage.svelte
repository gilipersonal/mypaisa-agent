<script lang="ts">
	// People (MA-32's pick 1a, Members and devices, under MA-184 1a's head): the members with one menu each, the invites
	// waiting and the security log, newest first. The owner's alone (ARCHITECTURE §4.5: the owner alone invites and
	// removes); the owner's own row has no menu, since they can neither pause nor remove themself, and their own sign-outs are
	// in You. Every action opens one dialog over the page, its second check inside it. With only the owner so far, the
	// list holds the first-run row: who to invite and how the link works. The security log opens on today; every day
	// before it is one line saying how many entries and what came first, opened in the page on request (MA-381, option a).
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { DropdownMenu } from 'bits-ui';
	import { MediaQuery, SvelteMap } from 'svelte/reactivity';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import CirclePlay from '@lucide/svelte/icons/circle-play';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Link from '@lucide/svelte/icons/link';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import UserX from '@lucide/svelte/icons/user-x';
	import {
		adminKeys,
		peopleQuery,
		type AdminAccess,
		type AdminInvite,
		type AdminMember,
		type Outcome,
		type WayIn
	} from '#lib/api/admin.ts';
	import MoreLine from '#lib/components/audit/MoreLine.svelte';
	import { OPEN_ROWS, OPEN_ROWS_PHONE, capped, isOpen, moreWords, namesLine } from '#lib/components/audit/fold.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import AdminHead from './AdminHead.svelte';
	import CancelInviteDialog from './CancelInviteDialog.svelte';
	import { useAdmin } from './context.ts';
	import DevicesDialog from './DevicesDialog.svelte';
	import InviteDialog from './InviteDialog.svelte';
	import MemberActionDialog from './MemberActionDialog.svelte';
	import { useNotice } from './notice.svelte.ts';
	import PageState from './PageState.svelte';
	import type { MemberAct } from './people.ts';

	let { access }: { access: AdminAccess } = $props();

	const kit = useAdmin();
	const notice = useNotice();
	const queries = useQueryClient();
	const people = createQuery(() => peopleQuery(kit.source));

	type Open =
		| { kind: 'invite'; role: 'member' | 'viewer' }
		| { kind: 'cancel'; invite: AdminInvite }
		| { kind: 'devices'; member: AdminMember }
		| { kind: 'act'; act: MemberAct; member: AdminMember; device?: string; way?: WayIn }
		| undefined;
	let open = $state<Open>();

	function done(outcome: Outcome) {
		open = undefined;
		notice.tell(outcome);
		void queries.invalidateQueries({ queryKey: adminKeys.all });
	}
	const close = () => {
		open = undefined;
	};
	const first = (m: AdminMember) => m.name.split(' ')[0] ?? m.name;

	const phone = new MediaQuery('(max-width: 599px)', false);
	const cap = $derived(phone.current ? OPEN_ROWS_PHONE : OPEN_ROWS);
	/** The member's own choices: a day of the log opened or folded, a day shown whole. */
	const logOpen = new SvelteMap<string, boolean>();
	const logWhole = new SvelteMap<string, boolean>();
	const entries = (n: number) => `${String(n)} ${n === 1 ? 'entry' : 'entries'}`;
	const CHIP = {
		owner: ['Owner', 'mp-hold'],
		member: ['Member', 'mp-neutral'],
		viewer: ['Viewer', 'mp-neutral']
	} as const;
</script>

<AdminHead {access} on="people" />

{#if people.isError}
	<PageState state="failed" onretry={() => void people.refetch()} />
{:else if !people.data}
	<PageState state="loading" page="people" />
{:else}
	{@const d = people.data}
	{#if !d.firstRun}
		<button
			type="button"
			class="mp-btn mp-btn-primary ad-invbtn ad-only-phone"
			onclick={() => (open = { kind: 'invite', role: 'member' })}
		>
			<UserPlus class="lc" aria-hidden="true" />Invite someone
		</button>
	{/if}
	<div class="mp-cols">
		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-members">
				<div class="ad-ch">
					<h2 id="ad-members" class="mp-hl">
						{d.firstRun ? 'Just you, so far' : `Members · ${String(d.members.length)}`}
					</h2>
					{#if !d.firstRun}
						<button
							type="button"
							class="mp-btn mp-btn-small mp-btn-primary ad-btn ad-only-wide"
							onclick={() => (open = { kind: 'invite', role: 'member' })}
						>
							<UserPlus class="lc" aria-hidden="true" />Invite someone
						</button>
					{/if}
				</div>
				<ul class="ad-prows">
					{#each d.members as m (m.id)}
						{@const [chip, tone] = m.status === 'paused' ? ['Paused', 'mp-pause'] : CHIP[m.role]}
						<li class="ad-prow">
							<span class="ad-av" class:own={m.role === 'owner'} aria-hidden="true">{m.initials}</span>
							<div class="rtx">
								<div class="ad-nm">
									<span class="mp-sub mp-w6">{m.name}</span>
									{#if m.you}<span class="mp-foot mp-ink2">· you</span>{/if}
									<span class="mp-chip chip-s {tone}">{chip}</span>
								</div>
								<span class="mp-foot mp-ink2">{m.line}</span>
							</div>
							{#if m.role !== 'owner'}
								<DropdownMenu.Root>
									<DropdownMenu.Trigger class="iconbtn ad-dots" aria-label="Actions for {first(m)}">
										<Ellipsis class="lc" aria-hidden="true" />
									</DropdownMenu.Trigger>
									<DropdownMenu.Portal>
										<DropdownMenu.Content
											class="mp ad-menu"
											align="end"
											sideOffset={6}
											aria-label="Actions for {first(m)}"
										>
											<div class="vm-h" aria-hidden="true">{first(m)}</div>
											{#if m.status === 'paused'}
												<DropdownMenu.Item
													class="vm-i"
													onSelect={() => (open = { kind: 'act', act: 'restore', member: m })}
												>
													<CirclePlay class="lc" aria-hidden="true" />Restore {first(m)}
												</DropdownMenu.Item>
											{:else}
												<DropdownMenu.Item class="vm-i" onSelect={() => (open = { kind: 'devices', member: m })}>
													<MonitorSmartphone class="lc" aria-hidden="true" />Devices and sign-ins…
												</DropdownMenu.Item>
												<DropdownMenu.Item
													class="vm-i"
													onSelect={() => (open = { kind: 'act', act: 'sign-out-everywhere', member: m })}
												>
													<LogOut class="lc" aria-hidden="true" />Sign out everywhere
												</DropdownMenu.Item>
												<DropdownMenu.Item
													class="vm-i"
													onSelect={() => (open = { kind: 'act', act: 'pause', member: m })}
												>
													<CirclePause class="lc" aria-hidden="true" />Pause {first(m)}
												</DropdownMenu.Item>
											{/if}
											<DropdownMenu.Separator class="vm-sep" />
											<DropdownMenu.Item
												class="vm-i danger"
												onSelect={() => (open = { kind: 'act', act: 'remove', member: m })}
											>
												<UserX class="lc" aria-hidden="true" />Remove from the household…
											</DropdownMenu.Item>
										</DropdownMenu.Content>
									</DropdownMenu.Portal>
								</DropdownMenu.Root>
							{/if}
						</li>
					{/each}
					{#if d.firstRun}
						<li class="ad-prow wr">
							<span class="mp-icontile mp-neutral"><UserPlus class="lc lc-s" aria-hidden="true" /></span>
							<div class="rtx">
								<span class="mp-sub mp-w6">Invite the people you share money with</span>
								<span class="mp-foot mp-ink2">
									A partner, a parent, or anyone else in the household. Each gets a link that works once, for 24 hours,
									as a member or a viewer.
								</span>
							</div>
							<button
								type="button"
								class="mp-btn mp-btn-small mp-btn-primary ad-btn"
								onclick={() => (open = { kind: 'invite', role: 'member' })}
							>
								<UserPlus class="lc" aria-hidden="true" />Invite someone
							</button>
						</li>
					{/if}
				</ul>
				<p class="ad-hint">
					<ShieldCheck class="lc" aria-hidden="true" />Every action here asks you to sign in again, is written to the
					audit log and tells you in the chat.
				</p>
			</section>

			{#if d.invites.length}
				<section class="mp-card cpad" aria-labelledby="ad-invites">
					<div class="ad-ch">
						<h2 id="ad-invites" class="mp-hl">
							{d.invites.some((i) => i.state === 'expired') ? 'Invites' : 'Invites waiting'} · {d.invites.length}
						</h2>
					</div>
					<ul class="ad-prows">
						{#each d.invites as inv (inv.id)}
							<li class="ad-prow wr">
								<span class="mp-icontile {inv.state === 'waiting' ? 'mp-pause' : 'mp-neutral'}">
									<Link class="lc lc-s" aria-hidden="true" />
								</span>
								<div class="rtx">
									<div class="ad-nm">
										<span class="mp-sub mp-w6">{inv.role === 'member' ? 'Member' : 'Viewer'} invite</span>
										<span class="mp-chip chip-s {inv.state === 'waiting' ? 'mp-pause' : 'mp-neutral'}">
											{inv.state === 'waiting' ? 'Waiting' : 'Expired'}
										</span>
									</div>
									<span class="mp-foot mp-ink2">{inv.line}</span>
								</div>
								{#if inv.state === 'waiting'}
									<button
										type="button"
										class="mp-btn mp-btn-tinted mp-btn-small"
										onclick={() => (open = { kind: 'cancel', invite: inv })}
									>
										Cancel invite
									</button>
								{:else}
									<button
										type="button"
										class="mp-btn mp-btn-tinted mp-btn-small"
										onclick={() => (open = { kind: 'invite', role: inv.role })}
									>
										Make a new one
									</button>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>

		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="ad-log">
				<div class="ad-ch">
					<h2 id="ad-log" class="mp-hl">Security log</h2>
					<span class="mp-foot mp-ink2">newest first</span>
				</div>
				<div class="ad-log">
					{#each d.log as day, i (day.day)}
						{@const dayOpen = isOpen(
							logOpen.get(day.day),
							day.day === 'Today',
							day.rows.some((r) => r.fresh)
						)}
						{@const all = logWhole.get(day.day) ?? false}
						{@const part = capped(day.rows, cap, all)}
						<h3 class="ad-logday">
							<button
								type="button"
								class="ad-logdh"
								aria-expanded={dayOpen}
								aria-controls="ad-logd-{i}"
								data-testid={TestIDs.foldDay}
								onclick={() => {
									logOpen.set(day.day, !dayOpen);
								}}
							>
								<span class="rtx">
									<span class="mp-sub mp-w6">{day.day} · {entries(day.rows.length)}</span>
									<span class="mp-foot mp-ink2">{namesLine(day.rows.map((r) => r.what))}</span>
								</span>
								{#if dayOpen}<ChevronUp class="lc chv" aria-hidden="true" />{:else}<ChevronDown
										class="lc chv"
										aria-hidden="true"
									/>{/if}
							</button>
						</h3>
						{#if dayOpen}
							<div class="ad-logd" id="ad-logd-{i}">
								{#each part.shown as r (r.id)}
									<div class="ad-logi" class:new={r.fresh}>
										<span class="ad-logt">{r.time}</span>
										<div class="rtx">
											<span class="mp-sub">{r.what}</span>
											<span class="mp-foot mp-ink2">{r.detail}</span>
										</div>
									</div>
								{/each}
								{#if day.rows.length > cap}
									<MoreLine
										cls="ad-more"
										words={moreWords(part.rest, entries(day.rows.length))}
										all={`Show all ${entries(day.rows.length)}`}
										expanded={all}
										of={day.day}
										onToggle={() => {
											logWhole.set(day.day, !all);
										}}
									/>
								{/if}
							</div>
						{/if}
					{/each}
				</div>
				<p class="mp-foot mp-ink2 pp">Sign-ins, links, invites and removals. Changes to the records are in Audit.</p>
			</section>
		</div>
	</div>

	{#if open?.kind === 'invite'}
		<InviteDialog
			household={d.household}
			owner={access.name}
			role={open.role}
			onclose={close}
			onmade={(o: Outcome) => {
				notice.tell({ said: o.said });
				void queries.invalidateQueries({ queryKey: adminKeys.all });
			}}
		/>
	{:else if open?.kind === 'cancel'}
		<CancelInviteDialog invite={open.invite} onclose={close} ondone={done} />
	{:else if open?.kind === 'devices'}
		{@const m = open.member}
		<DevicesDialog
			member={m}
			onclose={close}
			onsignout={(device: string) => (open = { kind: 'act', act: 'sign-out-device', member: m, device })}
			onunlink={(way: WayIn) => (open = { kind: 'act', act: 'unlink', member: m, way })}
			oneverywhere={() => (open = { kind: 'act', act: 'sign-out-everywhere', member: m })}
		/>
	{:else if open?.kind === 'act'}
		<MemberActionDialog
			act={open.act}
			member={open.member}
			device={open.device}
			way={open.way}
			onclose={close}
			ondone={done}
		/>
	{/if}
{/if}
