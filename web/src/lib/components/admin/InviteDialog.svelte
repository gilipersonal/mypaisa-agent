<script lang="ts">
	// Invite someone (MA-32; Members and invites 1a section 2): who it is for, Member or Viewer, each with what they will
	// see (§4.5's roles; an admin is made later from a member, in the chat, MA-308); what the link does; then the check,
	// which is the dialog's Confirm. The link follows in the same dialog once the check passes, with Copy link and
	// Share… (Share first on a phone). It is shown only now: to send it again, cancel it and make a new one.
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import Copy from '@lucide/svelte/icons/copy';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Info from '@lucide/svelte/icons/info';
	import Link from '@lucide/svelte/icons/link';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Share from '@lucide/svelte/icons/share';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import type { Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import Cons from './Cons.svelte';
	import { useNotice } from './notice.svelte.ts';
	import SecondCheck from './SecondCheck.svelte';

	let {
		household,
		owner,
		role: start = 'member',
		onclose,
		onmade
	}: {
		household: string;
		owner: string;
		role?: 'member' | 'viewer';
		onclose: () => void;
		/** The link is made: the list behind reads again; the dialog stays to show the link. */
		onmade: (o: Outcome) => void;
	} = $props();

	const notice = useNotice();
	const phone = new MediaQuery('(max-width: 599px)', false);
	let role = $state<'member' | 'viewer'>(untrack(() => start));
	let made = $state<NonNullable<Outcome['invite']>>();
	const uid = $props.id();
	const ROLES = [
		{
			id: 'member',
			title: 'Member',
			words:
				'Sees the household’s whole wealth and can ask the chat anything about it. The admins add and correct the records.'
		},
		{
			id: 'viewer',
			title: 'Viewer',
			words: 'Sees the household’s overview and what members share with them. Nothing else.'
		}
	] as const;

	function done(o: Outcome) {
		if (o.invite) made = o.invite;
		onmade(o);
	}

	async function copy() {
		if (!made) return;
		try {
			await navigator.clipboard.writeText(`https://${made.url}`);
			notice.tell({ toast: `Link copied. It works once, until ${made.until}.`, said: 'Link copied.' });
		} catch {
			notice.tell({ said: 'The link couldn’t be copied: select it and copy it instead.' });
		}
	}

	async function share() {
		if (!made) return;
		if (typeof navigator.share !== 'function') {
			await copy();
			return;
		}
		try {
			await navigator.share({ url: `https://${made.url}`, title: `Join the ${household} household on MyPaisa` });
		} catch {
			// the share sheet was closed: nothing to say
		}
	}
</script>

{#if made}
	{@const link = made}
	<AdminDialog title="The invite link is ready" icon={CircleCheck} tone="add" safe="Done" {onclose}>
		<p class="ad-checked"><CircleCheck class="lc" aria-hidden="true" />{link.checked}</p>
		<div class="ad-link"><Link class="lc" aria-hidden="true" /><code>{link.url}</code></div>
		<div class="ad-linkbtns">
			{#if phone.current}
				<button type="button" class="mp-btn mp-btn-primary ad-btn" onclick={() => void share()}>
					<Share class="lc" aria-hidden="true" />Share…
				</button>
				<button type="button" class="mp-btn mp-btn-tinted ad-btn" onclick={() => void copy()}>
					<Copy class="lc" aria-hidden="true" />Copy link
				</button>
			{:else}
				<button type="button" class="mp-btn mp-btn-primary ad-btn" onclick={() => void copy()}>
					<Copy class="lc" aria-hidden="true" />Copy link
				</button>
				<button type="button" class="mp-btn mp-btn-tinted ad-btn" onclick={() => void share()}>
					<Share class="lc" aria-hidden="true" />Share…
				</button>
			{/if}
		</div>
		<Cons
			items={[
				{ icon: Clock, words: [`Works once, until ${link.until}.`] },
				{
					icon: EyeOff,
					words: [`Anyone who has it can join as a ${link.role}: send it only to the person it is for.`]
				},
				{ icon: Info, words: ['Shown only now. To send it again later, cancel it and make a new one.'] }
			]}
		/>
		<h3 class="ad-sechead">What they see</h3>
		<div class="ad-see" aria-label="The join page, as they see it">
			<div class="ad-see-l">
				<div class="mp-hl">{owner} invited you to the {household} household</div>
				<p class="mp-foot pp">
					{link.role === 'viewer'
						? 'As a viewer you see the household’s overview and what its members share with you.'
						: 'As a member you see the household’s whole wealth and can ask the chat anything about it.'}
				</p>
			</div>
			<div class="ad-see-r" aria-hidden="true">
				<span class="door-apple">Continue with Apple</span>
				<span class="door-google">Continue with Google</span>
				<span class="mp-foot mp-ink2">Works once, until {link.until}</span>
			</div>
		</div>
	</AdminDialog>
{:else}
	<AdminDialog title="Invite someone" icon={UserPlus} {onclose}>
		<fieldset class="ad-roles">
			<legend class="sr-only">Who it is for</legend>
			{#each ROLES as r (r.id)}
				<label class="ad-role" class:on={role === r.id} for="{uid}-{r.id}">
					<input id="{uid}-{r.id}" type="radio" name="{uid}-role" value={r.id} bind:group={role} />
					<span class="rtx">
						<span class="mp-sub mp-w6">{r.title}</span><span class="mp-foot mp-ink2">{r.words}</span>
					</span>
				</label>
			{/each}
		</fieldset>
		<p class="ad-hint"><Info class="lc" aria-hidden="true" />An admin is made from a member, later, in the chat.</p>
		<Cons
			items={[
				{
					icon: Link,
					words: [`The link works once, for 24 hours, and joins only the ${household} household, as a ${role}.`]
				},
				{ icon: Eye, words: ['It is shown once, when it is made, with Copy link and Share.'] },
				{ icon: ScrollText, words: ['An audit row, and a line in your chat.'] }
			]}
		/>
		<SecondCheck what="make this link" action={{ kind: 'invite', role }} ondone={done} />
	</AdminDialog>
{/if}
