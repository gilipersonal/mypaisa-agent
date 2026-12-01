<script lang="ts">
	// Replay (MA-145; Web v4 · Admin center 1a section 2): the job goes back on its queue and runs once more. Its
	// handler is idempotent, so nothing runs twice. The check is its Confirm.
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Shield from '@lucide/svelte/icons/shield';
	import type { AlertItem, Outcome } from '#lib/api/admin.ts';
	import AdminDialog from './AdminDialog.svelte';
	import Cons from './Cons.svelte';
	import SecondCheck from './SecondCheck.svelte';

	let { alert, onclose, ondone }: { alert: AlertItem; onclose: () => void; ondone: (o: Outcome) => void } = $props();

	const again = $derived(alert.id === 'failed-again');
	const job = $derived(again ? 'Prices · Parag Parikh Flexi Cap' : 'Prices · Silver ETC');
</script>

<AdminDialog title="Replay 1 job?" icon={RotateCcw} {onclose}>
	<Cons
		items={[
			{ icon: RotateCcw, words: [`${job} goes back on `, { mono: 'mypaisa-prod-work' }, ' and runs once more.'] },
			{
				icon: Shield,
				words: [
					again
						? 'Its handler is idempotent, so nothing runs twice: until it runs, it keeps its last NAV, dated.'
						: 'Its handler is idempotent, so nothing runs twice and no figure changes: the 07:00 run already priced Silver ETC.'
				]
			},
			{ icon: ClipboardCheck, words: ['An audit row, and a line in the admins’ chat.'] }
		]}
	/>
	<SecondCheck what="replay this job" action={{ kind: 'replay', alert: alert.id }} {ondone} />
</AdminDialog>
