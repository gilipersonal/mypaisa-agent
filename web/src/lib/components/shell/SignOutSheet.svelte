<script lang="ts">
	// Sign out asks first (MA-390 1c, t6): a sheet that is plainly about you, the mark, "Sign out, Akash?", and in plain
	// words what this browser forgets and what does not change. Cancel holds the focus, so Enter or Esc keeps you in;
	// Sign out is the one red thing on it. From 600 px a 480-wide window in the middle; under it a sheet from the foot.
	// s1 (MA-185 round 2, picked 14 Dec 2026; MA-172, auth-design §3.7): under the buttons a hairline and Sign out
	// everywhere instead. Tapped, the same sheet asks the bigger question: every place forgets the sign-in, this browser
	// at once and the others the next time each asks, with Sign out everywhere as the one red button and Back beside it.
	// No second check: signing out only takes access away (§4.5). Apple is hidden until MA-162, so its lines name Google
	// and a passkey alone (OQ-4).
	import { Dialog } from 'bits-ui';
	import { tick } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import LogOut from '@lucide/svelte/icons/log-out';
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

	let content: HTMLElement | null = $state(null);
	/** The sheet asks the bigger question: sign out everywhere. */
	let everywhere = $state(false);
	const first = $derived(name.split(' ')[0] ?? name);

	async function ask(bigger: boolean) {
		everywhere = bigger;
		await tick();
		content?.querySelector<HTMLElement>('[data-safe]')?.focus();
	}
</script>

<Dialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o) onclose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="so-dim mp-fade" />
		<Dialog.Content
			class="mp so"
			bind:ref={content}
			data-testid={TestIDs.signOutSheet}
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
					<Mark size={40} />
					<Dialog.Title class="mp-hl">Sign out everywhere, {first}?</Dialog.Title>
					<Dialog.Description class="mp-sub mp-ink2">
						Every device and browser you are signed in on, this one too.
					</Dialog.Description>
				</div>
				<div class="so-list">
					<span class="mp-foot mp-ink2 mp-w6">Each of them forgets your sign-in</span>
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
						data-testid={TestIDs.signOutEverywhereConfirm}
						onclick={oneverywhere}
					>
						<LogOut class="lc lc-s" aria-hidden="true" />Sign out everywhere
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-small mp-btn-tinted min-h-11"
						data-safe
						onclick={() => void ask(false)}
					>
						Back
					</button>
				</div>
			{:else}
				<div class="flex flex-col items-start gap-2">
					<Mark size={40} />
					<Dialog.Title class="mp-hl">Sign out, {first}?</Dialog.Title>
					<Dialog.Description class="mp-sub mp-ink2">
						You are signed in here as {name}{role ? `, the household’s ${role.toLowerCase()}` : ''}.
					</Dialog.Description>
				</div>
				<div class="so-list">
					<span class="mp-foot mp-ink2 mp-w6">This browser forgets</span>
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
					<button type="button" class="mp-btn mp-btn-small mp-btn-tinted min-h-11" data-safe onclick={onclose}>
						Cancel
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-small so-out min-h-11"
						data-testid={TestIDs.signOutConfirm}
						onclick={onconfirm}
					>
						<LogOut class="lc lc-s" aria-hidden="true" />Sign out
					</button>
				</div>
				<div class="so-all">
					<button
						type="button"
						class="mp-btn mp-btn-plain mp-btn-small"
						data-testid={TestIDs.signOutEverywhere}
						onclick={() => void ask(true)}
					>
						Sign out everywhere instead
					</button>
					<span class="mp-foot mp-ink2">
						Every device and browser, this one too. No extra check: it only takes access away.
					</span>
				</div>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	/* s1: the second way out, under a hairline below the buttons (Web v5 · Sign out everywhere) */
	.so-all {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		padding-top: 12px;
		border-top: 1px solid var(--mp-line);
		margin-top: -4px;
	}
	.so-all .mp-btn-plain {
		margin-left: -8px;
	}
	/* the bigger question: its red button above Back, each the sheet's width */
	.so-foot.st {
		flex-direction: column;
		align-items: stretch;
	}
</style>
