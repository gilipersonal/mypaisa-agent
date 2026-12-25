<script lang="ts">
	import '../app.css';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SIGN_IN, isDoor } from '#lib/auth/guard.ts';
	import { appSession, browserStorage } from '#lib/auth/session.ts';
	import AppShell from '#lib/components/shell/AppShell.svelte';
	import { applyAppearance, readAppearance, systemDark } from '#lib/components/shell/appearance.ts';
	import { CAP_MS, curtain, settled } from '#lib/components/shell/curtain.ts';
	import { Places } from '#lib/components/shell/places.ts';
	import { routing } from '#lib/components/shell/route.svelte.ts';

	let { children }: { children: Snippet } = $props();
	// The one QueryClient is the session's (MA-185, auth-design §8.2): who is signed in is its members query, and a
	// session that ends while the app is open clears it and goes to the sign-in page through the app's own router.
	const session = appSession();
	session.go = () => goto(resolve(SIGN_IN));
	const queryClient = session.queries;

	/** Between two pages the old one holds this long under the route line while the new one reads (MA-390 1c, t2). */
	const HOLD_MS = 300;

	// The sign-in, join and claim pages (MA-185, 1b; MA-416) are drawn without the shell; they keep the appearance chosen
	// in this browser, which the shell applies everywhere else.
	const door = $derived(isDoor(page.url.pathname));
	$effect(() => {
		if (door) applyAppearance(document.documentElement, readAppearance(browserStorage()), systemDark());
	});

	let launched = false;
	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// MA-390 (1c): the curtain app.html paints covers a hard refresh, a sign-in and a sign-out. Once a page is in and
	// its first figures are read (at most 4 s from the first paint, MA-435), it lifts and the page reveals; on the door
	// there is nothing to read. While it hands the member to Google and back (MA-435 1c) the sign-in and claim pages
	// move it, so "Checking it's you" never shows after a sign-in; off the door it has nothing to hand, and goes.
	afterNavigate(() => {
		const shade = curtain();
		if (shade.handing) {
			if (!door) void shade.release();
			return;
		}
		if (shade.down) {
			// The shell is in and the session checked: the ring at its second step while the page reads; lift() fills it.
			// On a hard refresh and after a sign-in it says what it reads (the welcome waits for the ring to close, MA-432
			// a3); after a sign-out it keeps its own words.
			const title = page.url.pathname === '/' ? 'Home’s figures' : 'your figures';
			const reads = !launched || shade.arriving;
			shade.step('session', reads ? (door ? 'Checking it’s you' : `Reading ${title}`) : undefined);
			launched = true;
			void settled(queryClient, shade.capLeft()).then((inTime) => shade.lift(!inTime));
			return;
		}
		// Between pages: the line runs until the new page's first figures are in.
		void settled(queryClient, CAP_MS).then(() => {
			routing.moving = false;
		});
	});

	// The page scrolls inside the shell's #main, which the router leaves alone: a page opens at its top, and one gone back
	// to (the browser's Back, or a page's own way back) where it was left, the focus on what opened the page left
	// (MA-473). A page still short because its figures are being read is put there once they are in. While its cards
	// arrive the browser would take their movement for a change above the reader and drift by it, so its scroll anchoring
	// waits until they are in place.
	const places = new Places<WeakRef<HTMLElement>>();
	onNavigate((nav) => {
		const main = document.getElementById('main');
		if (!nav.from || !main) return;
		const on = document.activeElement;
		const opener = on instanceof HTMLElement && main.contains(on) ? new WeakRef(on) : undefined;
		places.leave(nav.from.url, { top: main.scrollTop, opener });
	});
	const ARRIVED_MS = 900;
	let arrival = 0;
	afterNavigate((nav) => {
		const main = document.getElementById('main');
		if (!nav.to || !main) return;
		const place = places.arrive(nav.from?.url, nav.to.url, nav.type === 'popstate');
		if (!place) return;
		const mine = ++arrival;
		main.style.overflowAnchor = 'none';
		const anchorAgain = () =>
			setTimeout(() => {
				if (mine === arrival) main.style.overflowAnchor = '';
			}, ARRIVED_MS);
		main.scrollTop = place.top;
		place.opener?.deref()?.focus({ preventScroll: true });
		const at = main.scrollTop;
		if (at >= place.top - 1) anchorAgain();
		else
			void settled(queryClient, CAP_MS).then(() => {
				if (mine === arrival && main.scrollTop === at) main.scrollTop = place.top;
				anchorAgain();
			});
	});

	// Between two pages of the app, the old page holds (a View Transition keeps it on screen) for up to HOLD_MS while the
	// new one reads, under the route line; then the new one shows its cards' shapes, and reveals. Where View Transitions
	// are missing, or under Reduce Motion, the new page shows its shapes at once.
	onNavigate((nav) => {
		const from = nav.from?.url.pathname;
		const to = nav.to?.url.pathname;
		if (!from || !to || from === to || curtain().down || isDoor(from) || isDoor(to)) return;
		routing.moving = true;
		if (!('startViewTransition' in document) || reduced()) return;
		return new Promise<void>((ready) => {
			const turn = document.startViewTransition(async () => {
				ready();
				await nav.complete;
				// No frames are drawn inside a View Transition's update, so the new page's queries are looked for after a
				// task, not a frame; the hold is never longer than HOLD_MS.
				await settled(queryClient, HOLD_MS, () => new Promise((done) => setTimeout(done, 0)));
			});
			// Another page asked for before this one shows skips the rest of this turn: the page still changes.
			turn.ready.catch(() => undefined);
		});
	});
</script>

<QueryClientProvider client={queryClient}>
	{#if door}
		{@render children()}
	{:else}
		<AppShell>
			{@render children()}
		</AppShell>
	{/if}
</QueryClientProvider>
