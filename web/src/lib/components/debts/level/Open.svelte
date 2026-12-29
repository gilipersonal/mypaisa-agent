<script module lang="ts">
	import type { Part } from '../loan/picture.ts';

	export const beside: readonly Part[] = ['stats', 'events'];
</script>

<script lang="ts">
	// A loan of which only the balance is known (MA-496, option 1d): it stands as high as it is today and goes on into the
	// mist. There is no month, no year and no flag, for none is on record; its island is on no chain, and the sun does not go
	// down. The page says what is missing, and what would give the line its end.
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
	import type { PictureProps } from '../loan/picture.ts';
	// the frame's own styles first, whichever file lands first
	import '#lib/styles/debts-loan.css';
	import '#lib/styles/debts-level.css';
	import Hill from './Hill.svelte';
	import Say from './Say.svelte';
	import Top from './Top.svelte';
	import Unknown from './Unknown.svelte';
	import { missingOf } from './missing.ts';
	import { walkOf } from './walk.ts';
	import { lineAt, lineSpoken } from './words.ts';

	let { sheet, drawn, look, hidden, wide, width, height, side, foot, frame }: PictureProps<LoanDraw> = $props();

	const walk = $derived(walkOf(drawn, hidden));
	const line = $derived(lineAt(drawn, walk, walk.now));
	const missing = $derived(missingOf(sheet));
	const endEdit = $derived(missing.find((m) => m.id === 'ends')?.field);
</script>

{#snippet head()}<Top {sheet} {frame} {wide} tight={width < 360} />{/snippet}

{#snippet add()}
	{#if endEdit}
		<button
			type="button"
			class="dl-btn field lvl-far"
			aria-haspopup="dialog"
			onclick={(e) => {
				frame.edit(endEdit, e.currentTarget);
			}}
		>
			<CalendarPlus class="lc" aria-hidden="true" />Add the end date
		</button>
	{/if}
{/snippet}
{#snippet strip()}<Say {line} {...endEdit && { acts: add }} />{/snippet}
{#snippet words()}
	{#if !wide}<Say {line} />{/if}
	{#if missing.length > 0}<Unknown {missing} />{/if}
{/snippet}

<Hill
	{drawn}
	{look}
	{walk}
	{hidden}
	{wide}
	{width}
	{height}
	{side}
	{foot}
	at={walk.now}
	here={walk.now}
	walker={false}
	label={sheet.title}
	valuetext={() => lineSpoken(line, hidden)}
	{strip}
	{...endEdit && { pill: add }}
/>
{@render frame.stand({ label: sheet.title, head, body: words })}
