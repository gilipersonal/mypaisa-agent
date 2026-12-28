<script lang="ts">
	// An asset's page as one picture with everything round it (MA-489, option 1a, picked 27 Dec 2026; drawn in
	// docs/design/reviews/MA-489/all): the head beside the picture, the line that says what is lit, the figures round it,
	// the key details, and a row of tiles for its events, what is not on record yet and its files. A part of the picture
	// and the figures it is about light each other. The What if is closed at first and opens a row of its own, where the
	// picture itself moves to the figure tried. The sheet round this page holds the one editor, what a corrected figure
	// keeps, and the viewer of its files (Sheet.svelte); here a figure is corrected over the page, and a row of a list in
	// its place. Every length, share and sentence is the api's.
	import type { Snippet } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { browserLeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { Picture } from '#lib/wealth/picture.ts';
	import type { FileRow, KeyDetail, RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
	import type { LedgerTab } from '../accounts.ts';
	import BalanceCurve from '../BalanceCurve.svelte';
	import Bits from '../Bits.svelte';
	import GrewCurve from '../GrewCurve.svelte';
	import type { CopyState } from '../key-details.svelte.ts';
	import Ledger from '../Ledger.svelte';
	import LineChart from '../LineChart.svelte';
	import OneValue from '../OneValue.svelte';
	import PaysIncome from '../PaysIncome.svelte';
	import WentIn from '../WentIn.svelte';
	import Details from './Details.svelte';
	import Drawing from './Drawing.svelte';
	import Facts from './Facts.svelte';
	import Foot from './Foot.svelte';
	import { Ghost } from './ghost.ts';
	import GraphStrip from './GraphStrip.svelte';
	import Head from './Head.svelte';
	import { editsOf, editTitle, find, footOf, keptIn, leftOf, partsOf, untold, type Lead, type Over } from './page.ts';
	import Opened from './Opened.svelte';
	import { PicState } from './pic.svelte.ts';
	import Pop from './Pop.svelte';
	import Sums from './Sums.svelte';
	import TryIt from './TryIt.svelte';

	let {
		sheet,
		picture,
		uid,
		back,
		editing,
		kept,
		copy,
		onEdit,
		onCancel,
		onBack,
		onOpenFile,
		value,
		editor,
		after,
		files
	}: {
		sheet: RecordSheet;
		picture: Picture;
		/** The sheet's id prefix: a pencil is `<uid>-e-<field>`, so the sheet puts the focus back on it. */
		uid: string;
		back: { href: '/assets' | '/debts'; label: string };
		/** The field open in the editor, if one is. */
		editing: string | undefined;
		/** The field last saved. */
		kept: string | undefined;
		copy: CopyState;
		/** Opens a field in the editor, from the pencil pressed where it has two. */
		onEdit: (field: string, from?: HTMLElement) => void;
		onCancel: () => void;
		/** Puts the focus back on a field's pencil. */
		onBack: (field: string) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		value: Snippet;
		/** The one editor. */
		editor: Snippet<[RecordEdit]>;
		/** What corrected fields keep: a correction waiting to be sent, or refused, or its saved line. */
		after: Snippet<[readonly string[]]>;
		files: Snippet<[readonly FileRow[]]>;
	} = $props();

	const shell = useShell();
	const privacy = usePrivacy();
	const shown = $derived(privacy.on ? untold(picture) : picture);
	const parts = $derived(partsOf(sheet, shown));
	const tiles = $derived(footOf(shown, parts, privacy.on));
	const whatIf = $derived(privacy.on ? undefined : sheet.trail?.whatIf);
	const pic = new PicState(
		() => shown,
		() => whatIf !== undefined
	);

	/** The line over the picture: what is tried, else what is lit, else the record at rest. */
	const line = $derived<readonly Bit[]>(
		pic.stop && whatIf ? [{ text: `${whatIf.label} ` }, pic.stop.say, { text: '.' }] : pic.says
	);

	/** What is open over the page, and what opened it. */
	let over = $state.raw<Over | undefined>();
	let opener: HTMLElement | undefined;
	/** The figure being corrected over the page: not one in an open list, which is corrected in its own row. */
	const edits = $derived(editsOf(sheet, parts));
	const correcting = $derived(over === undefined ? edits.find((e) => e.field === editing) : undefined);
	/** The last one, whose pencil the focus goes back to once it is closed. */
	let corrected = '';

	const factFields = $derived(
		parts.facts.flatMap((f) => (f.edit && f.edit.field !== sheet.valueEdit?.field ? [f.edit.field] : []))
	);
	const above = $derived([...(sheet.valueEdit ? [sheet.valueEdit.field] : []), ...factFields]);
	/** Which of an account's two lists the strip beside its graph has open over the page. */
	let listed = $state<LedgerTab | undefined>();
	const kepts = $derived(keptIn(sheet, parts, above));
	/** What the page keeps, a list that is open keeping its own. */
	const left = $derived(leftOf(kepts, over?.kind ?? (listed && 'ledger')));

	function correct(field: string, from?: HTMLElement) {
		corrected = field;
		onEdit(field, from);
	}
	function open(what: Over, from: HTMLElement) {
		opener = from;
		over = what;
	}
	function shut() {
		// closing a list leaves the row it was correcting as it was
		if (editing !== undefined) onCancel();
		over = undefined;
	}
	/** Opens the chat, closing what is over the page first. */
	function say(ask: string) {
		over = undefined;
		shell.openChat(ask);
	}

	const titleOf = (o: Over): string => {
		if (o.kind === 'note') return o.note.label;
		const tile = tiles.find((t) => t.id === o.kind);
		if (o.kind === 'missing') return 'Not on record';
		if (o.kind === 'events') return parts.events?.section.title ?? 'Events';
		if (o.kind === 'files') return parts.files?.section.title ?? 'Files';
		return tile?.label ?? '';
	};

	let root: HTMLElement | undefined = $state();
	let ghost: Ghost | undefined;
	$effect(() => {
		const made = new Ghost(browserLeavesEnv(), () => {
			const shade = document.createElement('div');
			shade.className = 'mp pg-ghost';
			document.body.append(shade);
			return shade;
		});
		ghost = made;
		return () => {
			made.stop();
		};
	});
	$effect(() => {
		// what was pressed shows what it belongs to, once both are lit
		if (pic.lit !== undefined && pic.from && root)
			ghost?.go(root, pic.from, { width: innerWidth, height: innerHeight });
		else ghost?.stop();
	});
</script>

{#snippet led({ section, index }: Lead)}
	{@const id = `${uid}-s${String(index)}`}
	{#if section.kind === 'one_value'}
		<OneValue {section} {id} />
	{:else if section.kind === 'income'}
		<PaysIncome {section} {id} />
	{:else if section.kind === 'grew'}
		<GrewCurve {section} {id} />
	{:else if section.kind === 'curve'}
		<BalanceCurve {section} />
	{:else if section.kind === 'went_in'}
		<!-- the two bars' lengths are the loss or the gain: hidden, none is drawn -->
		<WentIn section={privacy.on ? { ...section, rows: section.rows.map((r) => ({ ...r, share: 0 })) } : section} {id} />
	{:else}
		<LineChart chart={section.chart} large />
	{/if}
{/snippet}

{#snippet ledger(tab?: LedgerTab, opens?: string)}
	{@const own = find(sheet, 'ledger')}
	{#if own}
		<Ledger
			section={own.section}
			{uid}
			index={own.index}
			{editing}
			{kept}
			{onEdit}
			{editor}
			{after}
			{tab}
			{opens}
			bind:open={() => tab !== undefined && listed === tab, (now) => (listed = now ? tab : undefined)}
		/>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (Escape puts the light out from wherever the focus is on the page; every press is a button's own) -->
<div
	class="pg"
	bind:this={root}
	data-testid={TestIDs.picture}
	onkeydown={(e) => {
		pic.key(e.key);
	}}
>
	<div class="pg-top">
		<Head {sheet} {uid} {back} {editing} onEdit={correct} {value}>
			{#snippet keeps()}{#if sheet.valueEdit}{@render after([sheet.valueEdit.field])}{/if}{/snippet}
		</Head>
		<section class="pg-pic" class:asks={whatIf} aria-label="The picture">
			<p class="pg-say" aria-live={pic.scrubbing || pic.trying ? 'off' : 'polite'} data-testid={TestIDs.pictureSay}>
				{#key line}<span class:still={pic.scrubbing || pic.trying}><Bits bits={line} /></span>{/key}
				<span class="sr-only">{copy.said}</span>
			</p>
			{#if whatIf}
				<button
					type="button"
					class="pg-ask"
					aria-expanded={pic.trying}
					aria-controls="{uid}-try"
					data-testid={TestIDs.pictureTry}
					onclick={() => {
						pic.ask(!pic.trying);
					}}
				>
					What if<ChevronDown class="lc lc-s" aria-hidden="true" />
				</button>
			{/if}
			<div class="pg-draw" class:supposing={pic.stop !== undefined}>
				{#if picture.draw}
					<Drawing draw={picture.draw} {sheet} {pic} masked={privacy.on} />
				{:else if parts.lead}
					{@render led(parts.lead)}
				{/if}
			</div>
			<Sums sums={shown.sums ?? []} {pic} />
		</section>
	</div>
	{#if whatIf && pic.trying}<TryIt {whatIf} {pic} id="{uid}-try" />{/if}
	{#if picture.draw?.kind === 'graph'}
		<GraphStrip draw={picture.draw} {sheet} {pic} masked={privacy.on} {ledger} />
	{:else}
		<Facts
			facts={parts.facts}
			{pic}
			{uid}
			{editing}
			claimed={above.slice(0, sheet.valueEdit ? 1 : 0)}
			onEdit={correct}
		/>
		<div class="pg-keep">{@render after(factFields)}</div>
	{/if}
	{#if parts.details && parts.details.on.length > 0}
		<Details details={parts.details} {uid} claimed={above} {copy} onEdit={correct} {onOpenFile} />
	{/if}
	<div class="pg-keep">{@render after(left)}</div>
	<Foot {tiles} {pic} onOpen={open} />
</div>

{#if correcting}
	<Pop
		title={editTitle(correcting)}
		back={() => {
			onBack(corrected);
		}}
		onShut={onCancel}
	>
		<div class="pg-ed">{@render editor(correcting)}</div>
	</Pop>
{:else if over}
	<Pop
		title={titleOf(over)}
		back={() => {
			(opener?.isConnected ? opener : root?.querySelector<HTMLElement>('.pg-foot button'))?.focus({
				preventScroll: true
			});
		}}
		onShut={shut}
	>
		<Opened
			what={over}
			{parts}
			asks={shown.asks ?? []}
			{uid}
			{editing}
			masked={privacy.on}
			keeps={kepts.missing}
			{onEdit}
			onSay={say}
			{editor}
			{after}
			{files}
			{ledger}
		/>
	</Pop>
{/if}
