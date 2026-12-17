<script module lang="ts">
	// How the sheet was opened (MA-432 a1): Cancel takes the focus either way, but the design system's ring shows on it
	// only when the keyboard opened the sheet. A browser's own :focus-visible guess is unreliable for a focus moved by
	// script, so the last input is watched here, once for the page.
	let keyed = false;
	if (typeof window !== 'undefined') {
		window.addEventListener(
			'keydown',
			() => {
				keyed = true;
			},
			{ capture: true }
		);
		window.addEventListener(
			'pointerdown',
			() => {
				keyed = false;
			},
			{ capture: true }
		);
	}
</script>

<script lang="ts">
	// Sign out asks first (MA-390 1c, t6): a sheet that is plainly about you, the mark, "Sign out, Akash?", and in plain
	// words what this browser forgets and what does not change. Cancel holds the focus, so Enter or Esc keeps you in;
	// Sign out is the one red thing on it. From 600 px a 480-wide window in the middle; under it a sheet from the foot.
	// s1 (MA-185 round 2, picked 14 Dec 2026; MA-172, auth-design §3.7): under the buttons a hairline and Sign out
	// everywhere instead. Tapped, the same sheet asks the bigger question: every place forgets the sign-in, this browser
	// at once and the others the next time each asks, with Sign out everywhere as the one red button and Back beside it.
	// No second check: signing out only takes access away (§4.5). Apple is hidden until MA-162, so its lines name Google
	// and a passkey alone (OQ-4).
	// MA-432 (option A, board Web v5 · Sign out and the curtain A, a1): the sheet is the menus' raised paper (MA-413) with
	// its edge and long shadow, over a strong, lightly blurred dim; the box sits recessed; Sign out everywhere instead is a
	// full row with its icon and a chevron. Pressed, Sign out reads "Signing out…", the sheet steps back and the page
	// settles to 98% while the curtain rises (a2); the sheet stays, under the curtain, until the sign-in page is in.
	import { Dialog } from 'bits-ui';
	import { tick } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MonitorSmartphone from '@lucide/svelte/icons/monitor-smartphone';
	import Mark from '#lib/components/brand/Mark.svelte';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		name,
		role,
		onconfirm,
		oneverywhere,
		onclose
	}: {
		name: string;
		role: string;
		onconfirm: () => void;
		oneverywhere: () => void;
		onclose: () => void;
	} = $props();

	const uid = $props.id();
	let content: HTMLElement | null = $state(null);
	/** The sheet asks the bigger question: sign out everywhere. */
	let everywhere = $state(false);
	/** Signing out: the sheet steps back under the rising curtain and no longer answers. */
	let going = $state(false);
	/** The safe button holds the focus with no ring: the sheet was opened with a pointer, and no key has been pressed. */
	let quiet = $state(!keyed);
	const first = $derived(name.split(' ')[0] ?? name);

	/** The page behind settles back while the sheet steps away (loading.css, `html.mp-so-going`). */
	$effect(() => {
		if (!going) return;
		const root = document.documentElement;
		root.classList.add('mp-so-going');
		return () => {
			root.classList.remove('mp-so-going');
		};
	});

	async function ask(bigger: boolean) {
		everywhere = bigger;
		quiet = !keyed;
		await tick();
		content?.querySelector<HTMLElement>('[data-safe]')?.focus();
	}

	function go(then: () => void) {
		if (going) return;
		going = true;
		then();
	}
</script>

<Dialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o && !going) onclose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="so-dim" />
		<Dialog.Content
			class="mp so {going ? 'so-going' : ''}"
			bind:ref={content}
			data-testid={TestIDs.signOutSheet}
			aria-busy={going || undefined}
			onkeydown={() => {
				quiet = false;
			}}
			onOpenAutoFocus={(e: Event) => {
				const safe = content?.querySelector<HTMLElement>('[data-safe]');
				if (safe) {
					e.preventDefault();
					safe.focus();
				}
			}}
		>
			<div class="so-grab" aria-hidden="true"></div>
			{#if everywhere}
				<div class="flex flex-col items-start gap-2">
					<Mark size={48} />
					<Dialog.Title class="mp-t2">Sign out everywhere, {first}?</Dialog.Title>
					<Dialog.Description class="mp-sub mp-ink2">
						Every device and browser you are signed in on, this one too.
					</Dialog.Description>
				</div>
				<div class="so-list">
					<span class="mp-foot mp-w6">Each of them forgets your sign-in</span>
					<ul class="mp-sub">
						<li><Check class="lc" aria-hidden="true" />This browser, at once.</li>
						<li><Check class="lc" aria-hidden="true" />Every other browser, the next time each one asks.</li>
						<li><Check class="lc" aria-hidden="true" />Next time, each signs in with Google or your passkey.</li>
					</ul>
				</div>
				<p class="mp-foot mp-ink2">
					Nothing in the household changes. Everyone else stays signed in on their own devices.
				</p>
				<div class="so-foot st">
					<button
						type="button"
						class="mp-btn mp-btn-small so-out min-h-11"
						class:so-pressed={going}
						data-testid={TestIDs.signOutEverywhereConfirm}
						onclick={() => {
							go(oneverywhere);
						}}
					>
						<LogOut class="lc lc-s" aria-hidden="true" />{going ? 'Signing out everywhere…' : 'Sign out everywhere'}
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-small so-safe min-h-11"
						data-safe
						data-quiet={quiet || undefined}
						onclick={() => {
							if (!going) void ask(false);
						}}
					>
						Back
					</button>
				</div>
			{:else}
				<div class="flex flex-col items-start gap-2">
					<Mark size={48} />
					<Dialog.Title class="mp-t2">Sign out, {first}?</Dialog.Title>
					<Dialog.Description class="mp-sub mp-ink2">
						You are signed in here as {name}{role ? `, the household’s ${role.toLowerCase()}` : ''}.
					</Dialog.Description>
				</div>
				<div class="so-list">
					<span class="mp-foot mp-w6">This browser forgets</span>
					<ul class="mp-sub">
						<li>
							<Check class="lc" aria-hidden="true" />Your sign-in on this browser. Next time, sign in with Google or
							your passkey.
						</li>
						<li><Check class="lc" aria-hidden="true" />The figures it kept here so pages open quickly.</li>
						<li><Check class="lc" aria-hidden="true" />Anything you had typed in the chat and not sent.</li>
					</ul>
				</div>
				<p class="mp-foot mp-ink2">
					Nothing in the household changes. Everyone else stays signed in on their own devices.
				</p>
				<div class="so-foot">
					<button
						type="button"
						class="mp-btn mp-btn-small so-safe min-h-11"
						data-safe
						data-quiet={quiet || undefined}
						onclick={() => {
							if (!going) onclose();
						}}
					>
						Cancel
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-small so-out min-h-11"
						class:so-pressed={going}
						data-testid={TestIDs.signOutConfirm}
						onclick={() => {
							go(onconfirm);
						}}
					>
						<LogOut class="lc lc-s" aria-hidden="true" />{going ? 'Signing out…' : 'Sign out'}
					</button>
				</div>
				<div class="so-allw">
					<button
						type="button"
						class="so-all"
						data-testid={TestIDs.signOutEverywhere}
						aria-labelledby="{uid}-all"
						aria-describedby="{uid}-all-d"
						onclick={() => {
							if (!going) void ask(true);
						}}
					>
						<span class="so-all-ic"><MonitorSmartphone class="lc" aria-hidden="true" /></span>
						<span class="so-all-t">
							<span class="mp-sub mp-w6" id="{uid}-all">Sign out everywhere instead</span>
							<span class="mp-foot mp-ink2" id="{uid}-all-d">
								Every device and browser, this one too. No extra check: it only takes access away.
							</span>
						</span>
						<ChevronRight class="lc so-chev" aria-hidden="true" />
					</button>
				</div>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
