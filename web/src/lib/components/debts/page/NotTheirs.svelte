<script lang="ts">
	// A debt's page opened, or left open, for a member who owes nothing (QA of MA-501, QA-d9): the debt is someone else's,
	// so it says so in words and is a way to Debts. Nothing of the debt itself is drawn.
	import { resolve } from '$app/paths';
	import RecIcon from '#lib/components/records/RecIcon.svelte';

	import { ME } from '#lib/components/header/options.ts';

	let { title, who }: { title?: string | undefined; who?: string | undefined } = $props();
	const mine = $derived(who === ME);
	const whose = $derived(mine ? 'yours' : who ? `${who}’s` : 'this member’s');
</script>

<div class="solo">
	<div class="rec msg">
		<span class="mp-icontile"><RecIcon name="landmark" /></span>
		<div class="mtx">
			<h2 class="mp-t3 m-0">{title ? `${title} is` : 'This debt is'} not {whose}</h2>
			<p class="mp-sub mp-ink2 pp">
				{mine ? 'You have' : `${who ?? 'This member'} has`} no debt on record. Choose the household to see it again.
			</p>
		</div>
		<a class="mp-btn mp-btn-primary min-h-11" href={resolve('/debts')}>Go to Debts</a>
	</div>
</div>
