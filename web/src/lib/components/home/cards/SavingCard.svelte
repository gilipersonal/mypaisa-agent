<script lang="ts">
	// Where the saving went (MA-95; board MA-95 b 2b's second card): the month's saving split by where it is now, cash,
	// a loan's principal or investments, kept apart from the parts on purpose, so paying down a loan never reads as a
	// cause of the change. With Hide amounts on every amount is the mask; the bars and the shares stay.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Info from '@lucide/svelte/icons/info';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { SavingSplit } from '#lib/wealth/overview.ts';
	import { figText, pc } from './text.ts';
	import Words from './Words.svelte';
	import '../charts/charts.css';
	import './cards.css';

	let { saving }: { saving: SavingSplit } = $props();
	const privacy = usePrivacy();
</script>

<section class="mp-card cpad gcard" aria-labelledby="card-saving" data-testid={TestIDs.homeSaving}>
	<div class="ctl">
		<h2 id="card-saving" class="mp-hl ttl">{saving.title}</h2>
		<span class="mp-foot mp-ink2"><Words parts={saving.aside} /></span>
	</div>
	<div class="gs">
		{#each saving.rows as row, i (row.id)}
			<div class="gs-row">
				<div class="gs-top">
					<span class="gs-n">
						<span class="mp-sub mp-w6">{row.label}</span>
						<span class="mp-foot mp-ink2"><Words parts={row.note} /></span>
					</span>
					<span class="rv">
						<span class="mp-sub mp-w6 mp-num nowrap">{figText(row.fig, privacy.on)}</span>
						<span class="mp-foot mp-ink2 mp-num">{row.shareText}</span>
					</span>
				</div>
				<span class="mp-track gs-m" role="img" aria-label="{row.label}, {row.shareText} of the saving">
					<span class="mp-track-clip"><span class="cm" style:width={pc(row.share)} style:--i={i}></span></span>
				</span>
			</div>
		{/each}
	</div>
	<div class="gs-note">
		<Info class="lc lc-s" aria-hidden="true" />
		<span class="mp-foot mp-ink2">{saving.note}</span>
	</div>
	<a class="mp-btn mp-btn-plain mp-btn-small hc-lnk" href={resolve(saving.link.href)}>
		{saving.link.text}<ChevronRight class="lc lc-s" aria-hidden="true" />
	</a>
</section>
