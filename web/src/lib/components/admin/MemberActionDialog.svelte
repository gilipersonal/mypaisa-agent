<script lang="ts">
	// A member action (MA-102, MA-32; Web v4 · Admin center 1a section 6, Members and invites 1a section 6): pause,
	// restore, remove, sign out everywhere, sign out one device, or unlink a way in. One dialog says what happens before
	// it happens, its tile in the crimson kept for what takes access away, then the check is its Confirm.
	import { createQuery } from '@tanstack/svelte-query';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import CirclePlay from '@lucide/svelte/icons/circle-play';
	import CircleSlash from '@lucide/svelte/icons/circle-slash';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Shield from '@lucide/svelte/icons/shield';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Unlink from '@lucide/svelte/icons/unlink';
	import UserX from '@lucide/svelte/icons/user-x';
	import { devicesQuery, type AdminAction, type AdminMember, type Outcome, type WayIn } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import Cons from './Cons.svelte';
	import { useAdmin } from './context.ts';
	import { actWords, type MemberAct } from './people.ts';
	import SecondCheck from './SecondCheck.svelte';

	let {
		act,
		member,
		device,
		way,
		onclose,
		ondone
	}: {
		act: MemberAct;
		member: AdminMember;
		device?: string | undefined;
		way?: WayIn | undefined;
		onclose: () => void;
		ondone: (o: Outcome) => void;
	} = $props();

	const kit = useAdmin();
	const devices = createQuery(() => devicesQuery(kit.source, member.id));
	const words = $derived(devices.data ? actWords(act, devices.data, member.role, { device, way }) : undefined);
	const TILE = {
		pause: CirclePause,
		restore: CirclePlay,
		remove: UserX,
		'sign-out-everywhere': LogOut,
		'sign-out-device': LogOut,
		unlink: Unlink
	} as const;
	const ICON = {
		slash: CircleSlash,
		out: LogOut,
		shield: Shield,
		play: CirclePlay,
		audit: ClipboardCheck,
		phone: Smartphone,
		unlink: Unlink
	} as const;
	const action = $derived<AdminAction>(
		act === 'sign-out-device'
			? { kind: act, member: member.id, device: device ?? '' }
			: act === 'unlink'
				? { kind: act, member: member.id, way: way ?? 'apple' }
				: { kind: act, member: member.id }
	);
</script>

<AdminDialog
	title={words?.title ?? member.name}
	icon={TILE[act]}
	tone={words?.alert === false ? 'neutral' : 'alert'}
	{onclose}
>
	{#if words}
		<Cons items={words.cons.map((c) => ({ icon: ICON[c.icon], words: c.words }))} />
		<SecondCheck what={words.what} {action} {ondone} />
	{:else if devices.isError}
		<p class="ad-errl" role="alert">
			{member.name}’s devices couldn’t be read. Nothing has changed. Try again in a moment.
		</p>
	{:else}
		<div class="ad-skc" aria-busy="true">
			<span class="mp-skel ad-sk w90"></span><span class="mp-skel ad-sk w70"></span>
		</div>
	{/if}
</AdminDialog>
