<script lang="ts">
	// A notice (MA-35, b1): what a command did at once, or why it did nothing. Pause and resume say what stopped and
	// what still works, with the audit line under them; Hide amounts says it is this browser's; a member's pause is
	// refused with Tell and her own quiet hours; a pause that did not go through says plainly nothing changed. A bare
	// notice is the agent's plain words with its buttons under them.
	import type { NoticeCard } from '#lib/cards/basics.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Glyph from './Glyph.svelte';
	import '#lib/styles/basics.css';

	let { card, onTap }: { card: NoticeCard; onTap: (action: CardAction) => void } = $props();

	const body = $derived(card.body);
	const warn = $derived(body.icon === 'alert' || body.icon === 'lock');
</script>

{#snippet actions()}
	{#if body.actions?.length}
		<div class="cc-a bn-a">
			{#each body.actions as a (a.id)}
				<button
					type="button"
					class={a.plain ? 'mp-btn mp-btn-plain' : 'mp-btn mp-btn-tinted mp-btn-small'}
					data-testid={TestIDs.chatNoticeAction}
					data-action={a.id}
					onclick={() => {
						onTap(`basics.${a.id}`);
					}}
				>
					{#if a.icon}<Glyph name={a.icon} />{/if}{a.label}
				</button>
			{/each}
		</div>
	{/if}
{/snippet}

{#if body.bare}
	<div class="bn-bare" data-testid={TestIDs.chatNotice} data-notice={card.id}>
		<div class="ait">{body.title}</div>
		{@render actions()}
	</div>
{:else}
	<div
		class="cc bn"
		role="group"
		aria-label="{body.over}: {body.title}"
		data-testid={TestIDs.chatNotice}
		data-notice={card.id}
	>
		<div class="cc-h">
			<span class="mp-over mp-ink2 bn-over" class:bn-warn={warn}><Glyph name={body.icon} />{body.over}</span>
			<span class="mp-hl">{body.title}</span>
			{#if body.text}<p class="bn-text">{body.text}</p>{/if}
		</div>
		{#if body.lines?.length}
			<div class="cc-b">
				{#each body.lines as line, i (i)}
					<div class="lk"><Glyph name={line.icon} /><span>{line.text}</span></div>
				{/each}
			</div>
		{/if}
		{@render actions()}
		{#if body.audit}
			<div class="cc-f"><span class="bn-audit"><Glyph name="clipboard" />{body.audit}</span></div>
		{/if}
	</div>
{/if}
