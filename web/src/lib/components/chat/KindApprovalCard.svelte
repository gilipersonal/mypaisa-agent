<script lang="ts">
	// A new kind to approve (MA-197, MA-254; board Web v4 · Register in the chat 1a, section 6): the kind's lines, then
	// its generated checks updating in place: a meter and the four groups while they run (Approve drawn, not yet live),
	// every group's count once all 24 passed, or each failing case named, with Change it and Reject and never Approve.
	// Approve asks for the second check (ARCHITECTURE §4.5, MA-76): a dialog over the sheet, a sheet over the chat on a
	// phone, the member's passkey first, then Apple again, bound to this one change for five minutes. A failed passkey
	// offers it again and Apple instead; a spent check offers Start the check again; neither approves anything, and
	// Cancel approves nothing. The card then edits in place to approved, saying how it was checked.
	import { Dialog } from 'bits-ui';
	import { page } from '$app/state';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import History from '@lucide/svelte/icons/history';
	import Hourglass from '@lucide/svelte/icons/hourglass';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import {
		canApprove,
		checksTitle,
		groupCounts,
		groupLine,
		passedOf,
		runOf,
		SECOND_CHECK_MS,
		soFar,
		stepCheck,
		totalOf,
		type CheckEvent,
		type CheckState,
		type KindCard
	} from '#lib/cards/kind-approval.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { secondCheckFails } from '#lib/stub/register.ts';
	import '#lib/styles/register.css';

	let {
		card,
		privacy = false,
		onTap
	}: { card: KindCard; privacy?: boolean; onTap: (action: CardAction) => void } = $props();

	const body = $derived(card.body);
	const checks = $derived(body.checks);
	const total = $derived(totalOf(checks));
	const run = $derived(runOf(checks));
	const open = $derived(body.state === 'open');
	const over = $derived(
		`${body.over} · ${{ open: 'to approve', approved: 'approved', rejected: 'rejected' }[body.state]}`
	);
	const ranAt = $derived(checks.at ? timeOf(new Date(checks.at)) : '');
	const at = $derived(body.at ? timeOf(new Date(body.at)) : '');

	/** The second check, on this door only: whether its dialog is up, and where it stands. */
	let checking = $state(false);
	let check = $state<CheckState>({ step: 'ask', tries: 0 });
	let spend: ReturnType<typeof setTimeout> | undefined;

	function bind() {
		clearTimeout(spend);
		spend = setTimeout(() => {
			step('timeout');
		}, SECOND_CHECK_MS);
	}

	function begin() {
		if (!canApprove(body)) return;
		check = { step: 'ask', tries: 0 };
		checking = true;
		bind();
	}

	function step(event: CheckEvent) {
		check = stepCheck(check, event, secondCheckFails(page.url.search));
		if (event === 'again') bind();
		if (check.step === 'passed' && check.way) onTap(`kind.approve.${check.way}`);
		if (check.step === 'passed' || check.step === 'closed') {
			clearTimeout(spend);
			checking = false;
		}
	}

	/** Esc closes the check, not the chat sheet under it (the shell's Esc closes the sheet). */
	function esc(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		step('cancel');
	}

	$effect(() => () => {
		clearTimeout(spend);
	});
</script>

<div class="cc rg rk" role="group" aria-label={body.title}>
	<div class="cc-h">
		<span class="ovr">
			<span class="mp-over mp-ink2">{over}</span>
			{#if open}<span class="mp-chip chip-s mp-neutral">Admin</span>{/if}
		</span>
		<span class="mp-hl ttl">
			{#if body.state === 'approved'}<CircleCheck class="lc okk" aria-hidden="true" />{/if}{body.title}
		</span>
	</div>
	<div class="cc-b">
		{#if open}<p class="pp mp-sub mp-ink2 rk-about">{body.about}</p>{/if}
		{#each body.lines as line (line.label)}
			<div class="kvr">
				<span class="kvl">{line.label}</span><span class="kvv">{maskAmounts(line.value, privacy)}</span>
			</div>
		{/each}
		{#if body.state === 'approved'}
			<div class="kvr">
				<span class="kvl">Its checks</span><span class="kvv">{passedOf(checks)} of {total} passed</span>
			</div>
			{#if body.checked_with}
				<div class="kvr"><span class="kvl">Checked with</span><span class="kvv">{body.checked_with}</span></div>
			{/if}
			{#if body.note}<span class="mp-foot mp-ink2 cc-hint">{body.note}</span>{/if}
		{:else if open}
			<div class="cks" aria-live="polite">
				{#if checks.state === 'running'}
					<div class="flex items-center justify-between gap-2">
						<span class="mp-sub mp-w6">{checksTitle(checks)}</span>
						<span class="mp-foot mp-ink2">{soFar(checks)}</span>
					</div>
					<div
						class="mp-track ckbar"
						role="progressbar"
						aria-valuemin={0}
						aria-valuemax={total}
						aria-valuenow={run}
						aria-label="Its checks, {run} of {total} run"
					>
						<span style:width="{(run / total) * 100}%"></span>
					</div>
					{#each checks.groups as g (g.name)}
						{@const gl = groupLine(g)}
						<div class="ckg">
							<span class="ck-i" class:ok={gl.state === 'done'}>
								{#if gl.state === 'done'}<Check class="lc" aria-hidden="true" />
								{:else if gl.state === 'run'}<LoaderCircle class="lc" aria-hidden="true" />
								{:else}<Clock class="lc" aria-hidden="true" />{/if}
							</span>
							<span class="flex-1">{g.name}</span>
							<span class="mp-ink2">{gl.text}</span>
						</div>
					{/each}
					<span class="mp-foot mp-ink2">
						{total} cases from its field spec, run on the seed household, graded by code.
					</span>
				{:else if checks.state === 'passed'}
					<span class="ckok"><CircleCheck class="lc" aria-hidden="true" />{checksTitle(checks)}</span>
					<span class="mp-foot mp-ink2">
						{groupCounts(checks)}. Run on the seed household at {ranAt}, graded by code.
					</span>
				{:else}
					<span class="ckbad"><TriangleAlert class="lc" aria-hidden="true" />{checksTitle(checks)}</span>
					<span class="mp-foot mp-ink2">
						{passedOf(checks)} passed: {groupCounts(checks, true)}. These failed:
					</span>
					<ul class="ckfails">
						{#each checks.fails as fail (fail.words)}
							<li>
								<span class="ckx"><X class="lc" aria-hidden="true" /></span>
								<span class="flex min-w-0 flex-col">
									<span class="mp-sub mp-w6">{fail.group} · {maskAmounts(fail.words, privacy)}</span>
									<span class="mp-foot mp-ink2">{maskAmounts(fail.did, privacy)}</span>
								</span>
							</li>
						{/each}
					</ul>
					<span class="mp-foot mp-ink2">
						It cannot be approved while a case fails. Change it and the {total} run again.
					</span>
				{/if}
			</div>
		{/if}
	</div>
	{#if open}
		<div class="cc-a">
			{#if checks.state === 'failed'}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('kind.change');
					}}
				>
					Change it
				</button>
			{:else}
				<button
					type="button"
					class="mp-btn mp-btn-primary mp-btn-small"
					aria-disabled={!canApprove(body)}
					aria-describedby="{card.id}-why"
					onclick={begin}
				>
					Approve
				</button>
			{/if}
			<button
				type="button"
				class="mp-btn mp-btn-plain"
				onclick={() => {
					onTap('kind.reject');
				}}
			>
				Reject
			</button>
			{#if checks.state !== 'failed'}
				<span class="mp-foot mp-ink2" id="{card.id}-why">
					{checks.state === 'running'
						? `Approve opens when the ${String(total)} have run`
						: 'Approve asks you to sign in again'}
				</span>
			{/if}
		</div>
		<details class="cc-fold rg-fold">
			<summary>Technical<ChevronDown class="lc" aria-hidden="true" /></summary>
			<div class="tech">
				{#each body.tech as row (row.label)}
					<div class="kvr"><span class="kvl">{row.label}</span><code>{row.value}</code></div>
				{/each}
			</div>
		</details>
	{:else if body.state === 'approved'}
		<div class="cc-f">
			<span class="flex items-center gap-2"><History class="lc" aria-hidden="true" />Approved · in the audit log</span>
			<span>{at}</span>
		</div>
	{:else}
		<div class="cc-f"><span>Rejected · nothing was added</span><span>{at}</span></div>
	{/if}
</div>

<Dialog.Root
	bind:open={checking}
	onOpenChange={(o: boolean) => {
		if (!o) step('cancel');
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim rg-scrim" />
		<Dialog.Content class="mp rg-dlg" escapeKeydownBehavior="ignore" onkeydown={esc}>
			<span class="grab" aria-hidden="true"></span>
			<span class="dlg-ic" class:bad={check.step !== 'ask'} aria-hidden="true">
				{#if check.step === 'failed'}<TriangleAlert class="lc" />
				{:else if check.step === 'timedout'}<Hourglass class="lc" />
				{:else}<ShieldCheck class="lc" />{/if}
			</span>
			<Dialog.Title class="mp-t3 dlg-t">
				{check.step === 'failed'
					? 'That didn’t work'
					: check.step === 'timedout'
						? 'The check timed out'
						: 'Check it’s you'}
			</Dialog.Title>
			<Dialog.Description class="pp mp-sub">
				{#if check.step === 'failed'}
					<b class="c-alert" role="alert">The passkey check didn’t pass, so nothing was approved.</b> Try it again, or sign
					in with Apple instead. The kind waits, still to approve.
				{:else if check.step === 'timedout'}
					<b class="c-alert" role="alert">Five minutes passed, so nothing was approved.</b> Start it again to approve; the
					kind waits, still to approve.
				{:else}
					Approving a kind changes what every member can register, so MyPaisa asks you to sign in again. The check is
					bound to this one change and lasts five minutes.
				{/if}
			</Dialog.Description>
			<div class="dlg-what">
				<div class="kvr"><span class="kvl">Change</span><span class="kvv">{body.change}</span></div>
				<div class="kvr">
					<span class="kvl">Its checks</span><span class="kvv">{passedOf(checks)} of {total} passed</span>
				</div>
				<div class="kvr"><span class="kvl">Asked by</span><span class="kvv">{body.asked}</span></div>
			</div>
			<div class="dlg-acts">
				{#if check.step === 'timedout'}
					<button
						type="button"
						class="mp-btn mp-btn-primary"
						onclick={() => {
							step('again');
						}}
					>
						Start the check again
					</button>
				{:else}
					<button
						type="button"
						class="mp-btn mp-btn-primary"
						onclick={() => {
							step('passkey');
						}}
					>
						<KeyRound class="lc" aria-hidden="true" />{check.step === 'failed'
							? 'Try your passkey again'
							: 'Use your passkey'}
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-tinted"
						onclick={() => {
							step('apple');
						}}
					>
						Sign in with Apple again
					</button>
				{/if}
				<button
					type="button"
					class="mp-btn mp-btn-plain"
					onclick={() => {
						step('cancel');
					}}
				>
					Cancel
				</button>
			</div>
			<p class="pp mp-foot mp-ink2">
				{#if check.step === 'failed'}
					The server checks the answer against this change; a check for anything else is refused.
				{:else if check.step === 'timedout'}
					A new check is bound to this change for another five minutes.
				{:else}
					Nothing is approved until the check passes. A member who signs in with Google sees Google here.
				{/if}
			</p>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
