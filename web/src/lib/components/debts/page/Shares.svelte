<script lang="ts">
	// How the shares are worked out (MA-496): each member's figures side by side with the household's, and the api's own words.
	import Money from '#lib/components/records/Money.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import type { DebtsSummary } from '#lib/wealth/records.ts';

	let { summary }: { summary: DebtsSummary } = $props();
</script>

{#if summary.byMember}
	<table class="dr-shares">
		<thead>
			<tr>
				<th scope="col">Member</th><th scope="col">Owes</th><th scope="col">A month</th><th scope="col">
					Interest left
				</th>
			</tr>
		</thead>
		<tbody>
			{#each summary.byMember.rows as r (r.label)}
				<tr class:total={r.total}>
					<th scope="row">{r.label}</th>
					<td><Money fig={r.owes} /></td>
					<td><Money fig={r.month} /></td>
					<td><Money fig={r.interest} /></td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="dr-say"><Words text={summary.byMember.note} /></p>
{/if}
{#if summary.joint}
	<h3 class="dr-gh"><span>{summary.joint.title}<small>{summary.joint.aside}</small></span></h3>
	<p class="dr-say"><Words text={summary.joint.text} /></p>
{/if}
