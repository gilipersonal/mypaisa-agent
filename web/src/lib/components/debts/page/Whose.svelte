<script lang="ts">
	// Whose (MA-496, 1d): what each member owes, as a small range of their own on one scale with the others', a joint loan by
	// their part of it. One who owes nothing has calm water. A press opens theirs alone.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Money from '#lib/components/records/Money.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Small from '../ridge/Small.svelte';
	import CalmSea from './CalmSea.svelte';
	import { calm, highest, membersOf, type Member } from './members.ts';
	import type { Walk } from './walk.svelte.ts';

	let {
		walk,
		phone,
		onmember,
		onshares
	}: { walk: Walk; phone: boolean; onmember: (label: string) => void; onshares: () => void } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const members = $derived(membersOf(walk.page, walk));
	const most = $derived(highest(members, walk));
	const W = $derived(phone ? 104 : 112);
	const none = (m: Member) => m.sheets.length === 0;
</script>

{#snippet how(words: string)}
	<button type="button" class="dr-more" onclick={onshares}>
		<span>{words}</span><ChevronRight class="lc" aria-hidden="true" />
	</button>
{/snippet}

{#if members.length > 0}
	<section class="dr-sec dr-paper" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">Whose</h2>
			<span>{privacy.on ? 'heights are even' : 'on one scale'}</span>
			{#if !phone}{@render how('How it is shared')}{/if}
		</div>
		<ul class="dr-ws">
			{#each members as m (m.row.label)}
				<li>
					<button
						type="button"
						class="dr-w"
						aria-haspopup="dialog"
						onclick={() => {
							onmember(m.row.label);
						}}
					>
						<span class="pc">
							{#if none(m)}<CalmSea width={W} height={56} />{:else}
								<Small
									t={walk.t}
									sheets={m.sheets}
									width={W}
									height={56}
									most={privacy.on ? 1 : most}
									hidden={privacy.on}
									sun
								/>{/if}
						</span>
						<span class="tx">
							<b>{m.row.label}</b>
							<span>
								{#if !none(m)}<Money fig={m.row.month} /> a month{:else}{calm(m, privacy.on)}{/if}
							</span>
						</span>
						<b class="fg"><Money fig={m.row.owes} /></b>
					</button>
				</li>
			{/each}
		</ul>
		{#if phone}{@render how('How the shares are worked out')}{/if}
	</section>
{:else if walk.page.summary.joint}
	{@const joint = walk.page.summary.joint}
	<section class="dr-sec dr-paper" aria-labelledby="{uid}-t">
		<div class="dr-sh">
			<h2 id="{uid}-t">{joint.title}</h2>
			<span>{joint.aside}</span>
		</div>
		<p class="dr-say"><Words text={joint.text} /></p>
	</section>
{/if}
