<script lang="ts">
	// No budget yet (MA-96, board 25): what a budget is and how to start it, in the chat; beside it, what goes out each
	// month that the records already know. A member who is not an admin is told whose it is to set up.
	import ChartPie from '@lucide/svelte/icons/chart-pie';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { useShell } from '#lib/components/shell/actions.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { BudgetEmpty } from '#lib/wealth/budget.ts';

	let { empty, adminName }: { empty: BudgetEmpty; adminName: string } = $props();
	const shell = useShell();
</script>

<div class="mp-cols">
	<div class="mp-col">
		<section class="mp-card empty" aria-labelledby="bud-empty-h">
			<span class="eico"><ChartPie class="lc" aria-hidden="true" /></span>
			<h2 id="bud-empty-h" class="mp-hl pp">No budget yet</h2>
			{#if empty.admin}
				<p class="mp-sub mp-ink2 pp">
					A budget is each member’s take-home pay and a monthly plan for each category. Tell MyPaisa in the chat, in
					your own words:
				</p>
				<ul class="mp-sub">
					<li>“My take-home is £4,350 a month”</li>
					<li>“Plan £650 a month for groceries”</li>
					<li>or send a payslip or a bank statement</li>
				</ul>
				<button
					type="button"
					class="mp-btn mp-btn-primary mp-btn-small"
					onclick={() => {
						shell.openChat();
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Set up the budget in the chat
				</button>
			{:else}
				<p class="mp-sub mp-ink2 pp">
					A budget is each member’s take-home pay and a monthly plan for each category. Only an admin sets it up; {adminName}
					is one.
				</p>
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						shell.openChat();
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Ask in the chat
				</button>
			{/if}
		</section>
	</div>
	{#if empty.admin && empty.known.length > 0}
		<div class="mp-col">
			<section class="mp-card cpad" aria-labelledby="bud-known-h">
				<div class="flex flex-col gap-1">
					<span class="mp-over mp-ink2">Already known, from your records</span>
					<h2 id="bud-known-h" class="mp-hl pp">What goes out each month</h2>
				</div>
				<div class="lg">
					{#each empty.known as row (row.title)}
						<div class="lgl">
							<span class="grow1">
								<span class="mp-sub mp-w6">{row.title}</span>
								<span class="mp-foot mp-ink2">{row.sub}</span>
							</span>
							<span class="fig"><Amount fig={row.fig} /></span>
						</div>
					{/each}
				</div>
				<p class="mp-foot mp-ink2 pp">
					From the loans and the fund already recorded. They become lines of the budget once it has an income and a
					plan.
				</p>
			</section>
		</div>
	{/if}
</div>
