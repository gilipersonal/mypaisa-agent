<script lang="ts">
	// More (the owner, 5 Nov 2026, MA-334): under 1024 px the tab bar holds Chat, Home, Assets and Projection, and every
	// other page is one tap from here. From 1024 px the sidebar lists them all, and this page is the same list.
	// Sign out (MA-185): a quiet row of its own under the list, through the api, back to the sign-in page; its sheet offers
	// Sign out everywhere instead (s1, MA-172). From 1024 px it is at the sidebar's foot instead (the owner, 25 Nov 2026;
	// noted on Web v4 · Shell and chat).
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { createQuery } from '@tanstack/svelte-query';
	import { membersQuery } from '#lib/api/queries.ts';
	import { ApiWealthSource, signedInMember } from '#lib/api/wealth-api.ts';
	import { appSession, signedInLine } from '#lib/auth/session.ts';
	import { signOutBehindCurtain } from '#lib/auth/signout.ts';
	import SignOutSheet from '#lib/components/shell/SignOutSheet.svelte';
	import NavIcon from '#lib/components/shell/NavIcon.svelte';
	import { ADMIN, MORE_PAGES } from '#lib/components/shell/nav.ts';
	import { useAdminFlag } from '#lib/components/shell/role.ts';

	// A member who is not an admin never sees the Admin center (MA-184).
	const pages = useAdminFlag() ? MORE_PAGES : MORE_PAGES.filter((p) => p !== ADMIN);

	// Sign out asks first (MA-390 1c, t6), then signs out behind the curtain; the name is the member's as the api holds it.
	const session = appSession();
	const members = createQuery(() => membersQuery(new ApiWealthSource(session.api)));
	const who = $derived(signedInLine(signedInMember(members.data)));
	let asking = $state(false);
	async function signOut(everywhere: boolean) {
		// The sheet stays, under the curtain, until the sign-in page is in: it steps back as the curtain rises (MA-432 a2).
		try {
			await signOutBehindCurtain(session, everywhere, () => goto(resolve('/sign-in')));
		} finally {
			asking = false;
		}
	}
</script>

<svelte:head><title>More · MyPaisa</title></svelte:head>

<div class="mp-pagepad">
	<header class="mp-pagehead">
		<div>
			<h1 id="page-title" class="mp-large">More</h1>
			<p class="mp-foot mp-ink2">Every other page of MyPaisa</p>
		</div>
	</header>
	<nav class="mp-card cpad" aria-label="More pages">
		<div class="lrows">
			{#each pages as p (p.href)}
				<a class="lrow" href={resolve(p.href)}>
					<span class="mp-icontile mp-neutral"><NavIcon name={p.icon} small /></span>
					<span class="rtx mp-sub mp-w6">{p.label}</span>
					<ChevronRight class="lc lc-s mp-ink2" aria-hidden="true" />
				</a>
			{/each}
		</div>
	</nav>
	<div class="mp-card cpad">
		<div class="lrows">
			<button type="button" class="lrow" onclick={() => (asking = true)}>
				<span class="mp-icontile mp-neutral"><LogOut class="lc lc-s" aria-hidden="true" /></span>
				<span class="rtx mp-sub mp-w6">Sign out</span>
			</button>
		</div>
	</div>
</div>

{#if asking}
	<SignOutSheet
		name={who.name}
		role={who.role}
		onconfirm={() => void signOut(false)}
		oneverywhere={() => void signOut(true)}
		onclose={() => (asking = false)}
	/>
{/if}
