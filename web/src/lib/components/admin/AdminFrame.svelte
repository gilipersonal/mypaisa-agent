<script lang="ts" module>
	import type { AdminKit as Kit } from './context.ts';

	/** One stub for the life of the page, so a change made on People is still there on Spend and back again. */
	let kept: { key: string; kit: Kit } | undefined;
</script>

<script lang="ts">
	// The Admin center's frame (MA-184 1a): it provides the source and the sign-in again to every page under it, opens
	// only for an admin (People only for the owner; a member or a viewer is told the Admin center is the admins'), and
	// holds the toast and the line a screen reader hears after a change. The stub stands behind it until the backend
	// stories; the review switches in the address (`?as=`, `?admin=`, `?check=`) open it in the boards' states.
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import {
		accessQuery,
		adminKeys,
		alertsQuery,
		peopleQuery,
		spendQuery,
		type AdminAccess,
		type AdminPage
	} from '#lib/api/admin.ts';
	import { browserSession } from '#lib/auth/session.ts';
	import { StubAdminSource, scenariosOf } from '#lib/stub/admin.ts';
	import { StubSignIn, checkScriptOf } from '#lib/stub/admin-check.ts';
	import { DEFAULT_MEMBER } from '#lib/stub/household.ts';
	import { signedInAs } from '#lib/stub/source.ts';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import HeadControls from './HeadControls.svelte';
	import PageState from './PageState.svelte';
	import '#lib/styles/auth.css';
	import '#lib/styles/admin.css';
	import { provideAdmin, type AdminKit } from './context.ts';
	import { AdminNotice, provideNotice } from './notice.svelte.ts';

	let { page: on, children }: { page: AdminPage | undefined; children?: Snippet<[AdminAccess]> } = $props();

	const queries = useQueryClient();
	const search = window.location.search;
	const me = signedInAs(search) ?? browserSession().current()?.member ?? DEFAULT_MEMBER;
	const kit = kitFor(`${me}|${search}`, () => {
		const source = new StubAdminSource({ me, scenarios: scenariosOf(search) });
		return {
			source,
			signIn: new StubSignIn(
				() => source.accounts(),
				() => source.now(),
				checkScriptOf(search)
			)
		};
	});
	provideAdmin(kit);
	const notice = provideNotice(new AdminNotice());
	const access = createQuery(() => accessQuery(kit.source));

	// A page this member may not open: the owner's People for an admin who is not the owner goes to Spend.
	$effect(() => {
		const a = access.data;
		const first = a?.pages[0];
		if (!a || !first || (on && a.pages.includes(on))) return;
		const href = { people: '/admin/people', spend: '/admin/spend', alerts: '/admin/alerts' } as const;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, with the review switches kept
		void goto(`${resolve(href[first])}${page.url.search}`, { replace: true });
	});

	// MA-390 1c (t9): changing section shows the new one with its data, never a blank. The sections are pages, not one
	// query's keys, so once the member's pages are known the others are read ahead: a section opened later arrives
	// whole, and its shapes show only while a read is slow.
	$effect(() => {
		const pages = access.data?.pages ?? [];
		for (const p of pages) {
			if (p === on) continue;
			if (p === 'people') queries.query(peopleQuery(kit.source)).catch(ignore);
			else if (p === 'spend') queries.query(spendQuery(kit.source)).catch(ignore);
			else queries.query(alertsQuery(kit.source)).catch(ignore);
		}
	});

	/** A read ahead that failed is not this page's failure: the section's own read shows it when it is opened. */
	function ignore() {
		return undefined;
	}

	function kitFor(key: string, make: () => AdminKit): AdminKit {
		if (kept?.key !== key) {
			kept = { key, kit: make() };
			queries.removeQueries({ queryKey: adminKeys.all });
		}
		return kept.kit;
	}
</script>

{#if access.data}
	{#if access.data.pages.length === 0}
		<div class="mp-pagepad">
			<div class="mp-pagehead">
				<div class="flex flex-col gap-1">
					<h1 id="page-title" class="mp-large">Admin center</h1>
					<p class="mp-sub mp-ink2">
						The Admin center is for the household’s admins. Ask {access.data.role === 'viewer'
							? 'the owner'
							: 'an admin'}
						if something here needs changing.
					</p>
				</div>
			</div>
			<!-- MA-35: while the household is paused, its banner sits under the head, as on every page -->
			<PauseBanner />
			<a class="mp-btn mp-btn-tinted self-start" href={resolve('/')}>Go to Home</a>
		</div>
	{:else if on && access.data.pages.includes(on)}
		<div class="mp-pagepad adm">
			{@render children?.(access.data)}
		</div>
	{/if}
{:else}
	<!-- MA-390 1c: the frame before the member's pages are known: the head, the page row's place and the section's shapes -->
	<div class="mp-pagepad adm">
		<header class="mp-pagehead ad-head">
			<div class="ad-ttl">
				<h1 id="page-title" class="mp-large">Admin center</h1>
				<p class="ad-hsub"><span class="ad-env">Prod</span><span class="mp-skel ad-sk ad-sksm ad-skday-w"></span></p>
			</div>
			<HeadControls />
		</header>
		<PauseBanner />
		{#if access.isError}
			<PageState state="failed" onretry={() => void access.refetch()} />
		{:else}
			<span class="mp-skel ad-sk ad-sknav" aria-hidden="true"></span>
			<PageState state="loading" page={on} />
		{/if}
	</div>
{/if}

{#if notice.toast}
	<div class="mp-toast ad-toast" role="status"><CircleCheck class="lc" aria-hidden="true" />{notice.toast}</div>
{/if}
<p class="sr-only" aria-live="polite">{notice.toast ? '' : notice.said}</p>
