<script lang="ts">
	// How each XIRR is worked out (MA-217, round 2's 2c; board Web v4 · Assets and debts 1a, t4, 23): the summary's card
	// that counts the household's XIRRs by method, from pay-ins, from valuations and at the default, with what each
	// covers, and the records that take none. Every word is the document's.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { XirrMethods } from '#lib/wealth/records.ts';
	import RecIcon from './RecIcon.svelte';
	import Words from './Words.svelte';

	let { methods }: { methods: XirrMethods } = $props();
	const uid = $props.id();
</script>

<section class="mp-card cpad" aria-labelledby="{uid}-h" data-testid={TestIDs.xirrMethods}>
	<div class="ctl">
		<h2 id="{uid}-h" class="mp-hl m-0">{methods.title}</h2>
		<span class="mp-foot mp-ink2">{methods.aside}</span>
	</div>
	<ul class="xw-mlist m-0 list-none p-0">
		{#each methods.rows as r (r.method)}
			<li class="li4">
				<span class="mp-chip chip-s mchip {r.method === 'default' ? 'mp-pause' : 'mp-neutral'}">
					<RecIcon name="info" small />{r.label}
				</span>
				<span class="rt">
					<span class="mp-sub">{r.count}</span>
					<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
				</span>
			</li>
		{/each}
	</ul>
	{#if methods.foot}
		<p class="ftn mp-foot mp-ink2 pp"><RecIcon name="square-function" small /><span>{methods.foot}</span></p>
	{/if}
</section>
