<script lang="ts">
	// The ways to cover a gap (MA-263; boards Web v4 · Plans in the chat, 2a a card per step, and its states): best fit
	// first, each with what it changes, its effect on every year as chips, why it ranks there and its own Confirm. The
	// best fit is open; the others open under What changes. Two more ways sit folded under the card, and its technical
	// lines under Technical. A member who is not an admin sees a lock where Confirm would be. Every amount in its words
	// is masked in privacy mode.
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Lock from '@lucide/svelte/icons/lock';
	import { SvelteSet } from 'svelte/reactivity';
	import type { WaysCard } from '#lib/cards/ways.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';

	let {
		card,
		privacy = false,
		onTap
	}: {
		card: WaysCard;
		privacy?: boolean;
		onTap: (action: CardAction) => void;
	} = $props();

	const body = $derived(card.body);
	const mask = (t: string) => maskAmounts(t, privacy);
	/** The ways opened with What changes, on this door only. */
	const opened = new SvelteSet<string>();
	const idOf = (way: string) => `${card.id}-${way}`;
</script>

<div class="cc pk pk-ways" role="group" aria-label="{body.over}: {body.title}">
	<div class="cc-h">
		<span class="mp-over mp-ink2">{body.over}</span>
		<span class="mp-hl">{body.title}</span>
		<span class="mp-sub mp-ink2">{mask(body.sub)}</span>
	</div>
	{#if body.lock}
		<div class="pk-b">
			<div class="pk-lock"><Lock class="lc" aria-hidden="true" /><span>{body.lock}</span></div>
		</div>
	{/if}
	{#each body.ways as way (way.id)}
		{@const open = way.open || opened.has(way.id)}
		<div class="pk-way" role="group" aria-labelledby={idOf(way.id)}>
			<div class="pk-wh">
				<span class="pk-rk" class:one={way.rank === 1} aria-hidden="true">{way.rank}</span>
				<span class="mp-hl f1" id={idOf(way.id)}>
					<span class="sr-only">Way {way.rank}: </span>{mask(way.title)}
				</span>
			</div>
			{#if open}
				<ul class="pk-chg" id="{idOf(way.id)}-chg">
					{#each way.changes as change (change)}<li><i></i><span>{mask(change)}</span></li>{/each}
				</ul>
			{/if}
			<div class="pk-eff">
				{#each way.effects as effect (effect.t)}
					<span class="mp-chip tnum" class:mp-neutral={effect.tone === 'neutral'} class:mp-add={effect.tone === 'good'}>
						{mask(effect.t)}
					</span>
				{/each}
			</div>
			{#if open}<p class="pp mp-foot mp-ink2">{mask(way.why)}</p>{/if}
			{#if body.apply}
				<div class="pk-wacts">
					<button
						type="button"
						class="mp-btn mp-btn-small"
						class:mp-btn-primary={way.rank === 1}
						class:mp-btn-tinted={way.rank !== 1}
						aria-describedby={idOf(way.id)}
						onclick={() => {
							onTap(`way.${way.id}`);
						}}
					>
						Confirm this way
					</button>
					{#if way.fold}
						<button
							type="button"
							class="mp-btn mp-btn-plain mp-btn-small"
							aria-expanded={open}
							aria-describedby={idOf(way.id)}
							onclick={() => {
								if (opened.has(way.id)) opened.delete(way.id);
								else opened.add(way.id);
							}}
						>
							What changes
						</button>
					{/if}
				</div>
			{/if}
		</div>
	{/each}
	{#if body.done}
		<p class="pk-wdone" role="status"><CircleCheck class="lc" aria-hidden="true" /><span>{body.done}</span></p>
	{/if}
	{#if body.more}
		<details class="pk-fold" open={body.more.open}>
			<summary>{body.more.label}<ChevronDown class="lc" aria-hidden="true" /></summary>
			<div class="pk-more">
				{#each body.more.ways as more (more.id)}
					<div class="pk-mw" role="group" aria-labelledby={idOf(more.id)}>
						<span class="mp-sub mp-w6" id={idOf(more.id)}>{mask(more.title)}</span>
						<span class="mp-foot mp-ink2">{mask(more.note)}</span>
						{#if more.confirm && body.apply}
							<button
								type="button"
								class="mp-btn mp-btn-small mp-btn-tinted"
								aria-describedby={idOf(more.id)}
								onclick={() => {
									onTap(`way.${more.id}`);
								}}
							>
								Confirm this way
							</button>
						{/if}
					</div>
				{/each}
			</div>
		</details>
	{/if}
	<details class="pk-fold" open={body.tech.open}>
		<summary>{body.tech.label}<ChevronDown class="lc" aria-hidden="true" /></summary>
		<div class="pk-tech">
			{#each body.tech.lines as line (line)}<span>{mask(line)}</span>{/each}
		</div>
	</details>
</div>
