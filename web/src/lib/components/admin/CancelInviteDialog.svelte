<script lang="ts">
	// Cancel an invite (MA-32; Members and invites 1a section 4): one dialog says what happens, its tile in the crimson
	// kept for destructive actions, then the check is the cancel. Its foot says Keep it rather than Cancel, so the word
	// is not said twice; the focus opens on Keep it.
	import Ban from '@lucide/svelte/icons/ban';
	import Link2Off from '@lucide/svelte/icons/link-2-off';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import type { AdminInvite, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import Cons from './Cons.svelte';
	import SecondCheck from './SecondCheck.svelte';

	let { invite, onclose, ondone }: { invite: AdminInvite; onclose: () => void; ondone: (o: Outcome) => void } =
		$props();

	// "Made today at 10:20 · …": the time it was made, as the list says it.
	const made = $derived(invite.line.split(' · ')[0]?.replace('Made ', 'made ') ?? 'made');
</script>

<AdminDialog title="Cancel this invite?" icon={Link2Off} tone="alert" safe="Keep it" {onclose}>
	<Cons
		items={[
			{ icon: Link2Off, words: [`The ${invite.role} invite you ${made} stops working at once. Nobody has used it.`] },
			{ icon: Ban, words: ['Anyone who opens the link is told it was cancelled.'] },
			{ icon: ScrollText, words: ['An audit row, and a line in your chat.'] }
		]}
	/>
	<SecondCheck what="cancel this invite" action={{ kind: 'cancel-invite', invite: invite.id }} {ondone} />
</AdminDialog>
