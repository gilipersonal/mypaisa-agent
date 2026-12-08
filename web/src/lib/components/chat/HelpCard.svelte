<script lang="ts">
	// Help (MA-35, b1; board Web v4 · Chat basics, help): what MyPaisa does, grouped by who may do it, each row a button
	// that runs it, its command at the right. Two columns where the card is wide, one under 560 px; a member who is not an
	// admin sees only what she may do, and one line naming who does the rest.
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import type { HelpCard, HelpRow } from '#lib/cards/basics.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Glyph from './Glyph.svelte';
	import '#lib/styles/basics.css';

	let { card, onRun }: { card: HelpCard; onRun: (run: string) => void } = $props();

	const body = $derived(card.body);
	/** The first column holds what everyone may do; the second what admins and the owner may. */
	const columns = $derived([body.groups.slice(0, 2), body.groups.slice(2)].filter((c) => c.length > 0));
</script>

{#snippet row(r: HelpRow)}
	<button
		type="button"
		class="hrw"
		data-testid={TestIDs.chatHelpRow}
		data-run={r.run}
		onclick={() => {
			onRun(r.run);
		}}
	>
		<Glyph name={r.icon} />
		<span class="hr-l">
			<span>{r.label}</span>
			{#if r.note}<span class="hr-n">{r.note}</span>{/if}
		</span>
		{#if r.command}<span class="hk">{r.command}</span>{/if}
	</button>
{/snippet}

<div class="cc bh" role="group" aria-label={body.title} data-testid={TestIDs.chatHelp}>
	<div class="cc-h">
		<span class="mp-over mp-ink2 bh-over"><CircleQuestionMark class="lc" aria-hidden="true" />{body.over}</span>
		<span class="mp-hl">{body.title}</span>
		<p class="bh-text">{body.text}</p>
	</div>
	<div class="hgrid" class:one={columns.length === 1}>
		{#each columns as column, c (c)}
			<div class="hcol">
				{#each column as group (group.head)}
					<div class="hg" role="group" aria-label={group.head}>
						<span class="hg-h">{group.head}</span>
						{#each group.rows as r (r.id)}{@render row(r)}{/each}
					</div>
				{/each}
			</div>
		{/each}
	</div>
	{#if body.others}<p class="bh-others">{body.others}</p>{/if}
	<div class="cc-f"><span>{body.foot}</span></div>
</div>
