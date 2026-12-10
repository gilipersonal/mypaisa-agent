<script lang="ts">
	// Sign out asks first (MA-390 1c, t6): a sheet that is plainly about you, the mark, "Sign out, Akash?", and in plain
	// words what this browser forgets and what does not change. Cancel holds the focus, so Enter or Esc keeps you in;
	// Sign out is the one red thing on it. From 600 px a 480-wide window in the middle; under it a sheet from the foot.
	import { Dialog } from 'bits-ui';
	import Check from '@lucide/svelte/icons/check';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Mark from '#lib/components/brand/Mark.svelte';
	import { TestIDs } from '#lib/test-ids.ts';

	let { name, role, onconfirm, onclose }: { name: string; role: string; onconfirm: () => void; onclose: () => void } =
		$props();

	let content: HTMLElement | null = $state(null);
	const first = $derived(name.split(' ')[0] ?? name);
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
						<Check class="lc" aria-hidden="true" />Your sign-in on this browser. Next time, sign in with Apple, Google
						or your passkey.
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
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
