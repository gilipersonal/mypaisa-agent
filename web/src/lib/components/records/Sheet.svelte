<script lang="ts">
	// One record on one sheet (MA-217, MA-214; boards One asset, A deposit, Correcting a value, One loan, The other
	// records): what it is and whose, its value, the line it draws, its figures, its XIRR's method chip (2c), the button
	// that opens how it is worked out,
	// a loan's split by year and its what-ifs, its events and its files. An admin corrects an editable figure in place,
	// the one way every page does (MA-201, f1): its row opens into the editor, and once saved keeps the audit line; saved
	// offline, it waits in this browser. A member who is not one sees no pencil and no Update, and a line saying who
	// can. Update opens the chat on the record, and its Ask is the page head's (MA-80 a1): nothing is created or deleted here.
	// Its value counts up once as it reveals (MA-390 1c). A file the api lists opens in the viewer over the page, its
	// opening logged (MA-148, the pick A: FileViewer.svelte, viewer.svelte.ts). An MIS (MA-450, board An MIS deposit)
	// adds its payout beside its rate, its payouts on a strip, and what comes back at maturity; its rate and opening day
	// are corrected in place there. Every sheet ends with its key details just above Files (MA-452, board Web v4 · Key
	// details: KeyDetails.svelte), each row corrected in place in the one editor, Read from opening its kept file here.
	// An investment account (MA-459, board Investments 1a) leads with its curve, then its returns, every payment and
	// balance by date, each amount and date corrected in the same editor, and what is inside it. Each Save carries its own request id, kept while the same Save is tried again, so it is written
	// once; once kept, the row says who and when from the api's answer. A pension (MA-471, board Web v5 · A pension 1a)
	// leads with how it grew, or its one value, or the income it will pay, and sets its own details two across.
	// From 900 px of page its parts stand on two sides under its head (MA-473, board Web v5 · An open asset 1a): what it
	// did at the left, what it is at the right (sides.ts); under that they are one column, in the api's order.
	// An asset the api sends a picture of is its island through time instead (MA-501, 1b: through/AssetPage.svelte);
	// the editor, its saving, the kept files and the viewer are the same ones, held here. So is a debt the api sends a
	// drawing of (MA-496: debts/loan/Debt.svelte), fetched with its picture; until both are here its shape stands, and
	// where they cannot be fetched the sheet is the plain one.
	import { createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import FileText from '@lucide/svelte/icons/file-text';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Lock from '@lucide/svelte/icons/lock';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import { openDocument } from '#lib/api/documents.ts';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { correctRecordMutation, wealthKeys } from '#lib/api/queries.ts';
	import { appSession } from '#lib/auth/session.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import type { DebtLook } from '#lib/components/debts/parts.ts';
	import { SaveId } from '#lib/components/correct/record-correcting.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed, keptCount } from '#lib/components/lists/paging.ts';
	import { moved } from '#lib/components/loading/moved.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import TwoSides from '#lib/components/shell/TwoSides.svelte';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { refusalWords } from '#lib/wealth/correct-outbox.ts';
	import { changeOf, fromRecord, keptLine, type KeptLine } from '#lib/wealth/edit.ts';
	import type {
		FileRow,
		KeyDetail,
		RecordEdit,
		RecordSheet,
		RowSource,
		SheetSection,
		Stat
	} from '#lib/wealth/records.ts';
	import BalanceCurve from './BalanceCurve.svelte';
	import Bars from './Bars.svelte';
	import Bits from './Bits.svelte';
	import DatedRows from './DatedRows.svelte';
	import FileViewer from './FileViewer.svelte';
	import GrewCurve from './GrewCurve.svelte';
	import History from './History.svelte';
	import Inside from './Inside.svelte';
	import KeyDetails from './KeyDetails.svelte';
	import { fromRow, provideKeptFiles, type KeptFiles } from './kept-files.ts';
	import { browserCopy, CopyState } from './key-details.svelte.ts';
	import Ledger from './Ledger.svelte';
	import LineChart from './LineChart.svelte';
	import Money from './Money.svelte';
	import { fileKey, opensFile, saveLink } from './open-file.ts';
	import OneValue from './OneValue.svelte';
	import PayoutStrip from './PayoutStrip.svelte';
	import PaysIncome from './PaysIncome.svelte';
	import PensionDetails from './PensionDetails.svelte';
	import RecChip from './RecChip.svelte';
	import RecordShape from './RecordShape.svelte';
	import RecIcon from './RecIcon.svelte';
	import Returns from './Returns.svelte';
	import SheetTrail from './SheetTrail.svelte';
	import { inOneColumn, onTwoSides, type Part } from './sides.ts';
	import SourceMark from './SourceMark.svelte';
	import WentIn from './WentIn.svelte';
	import AssetPage from './through/AssetPage.svelte';
	import type { Told } from './through/press.ts';
	import Words from './Words.svelte';
	import XirrChip from './XirrChip.svelte';
	import { FileViewerState, isPhoto, type ViewerFile, type ViewerParts } from './viewer.svelte.ts';

	let {
		sheet,
		back,
		wide = false,
		look
	}: {
		sheet: RecordSheet;
		back: { href: '/assets' | '/debts'; label: string };
		/** The page has room for two sides. */
		wide?: boolean;
		/** What stands for a debt on Debts, where that page has been read; its own drawing wears the same (MA-496). */
		look?: DebtLook | undefined;
	} = $props();

	const source = useWealth();
	const shell = useShell();
	const corrections = useCorrections();
	const privacy = usePrivacy();
	const queries = useQueryClient();
	const uid = $props.id();
	/** The figure being corrected: one at a time on the sheet. */
	let editing = $state<string | undefined>();

	const correct = createMutation(() => ({
		...correctRecordMutation(source),
		// Kept or refused, every wealth page reads again (as records.changed does): a refusal because the record moved
		// shows the new figure as Before.
		onSettled: () => queries.invalidateQueries({ queryKey: wealthKeys.all })
	}));
	/** A pension's own page (MA-471), by the section it leads with. */
	const pension = $derived(
		sheet.sections.some((s) => s.kind === 'grew' || s.kind === 'one_value' || s.kind === 'income')
	);
	const column = $derived(wide ? [] : inOneColumn(sheet));
	const sides = $derived(wide ? onTwoSides(sheet) : { left: [], right: [] });
	const refused = $derived(correct.error ? refusalWords(correct.error, correct.variables.field) : undefined);
	const saveId = new SaveId();
	/** The figure saved last on this sheet and its line, from the service's answer (MA-459). */
	let kept = $state.raw<{ field: string; line: KeptLine } | undefined>();

	/** The record's value is the page's headline: it counts up once as the sheet reveals (MA-390 1c, t4), and not again
	 * when it gains or loses its pencil. */
	const counted = { once: false };
	onMount(() => {
		counted.once = true;
	});

	const keyOf = (field: string) => `record:${sheet.id}:${field}`;

	function open(field: string, from?: HTMLElement) {
		pencilOn = from;
		correct.reset();
		saveId.done();
		corrections.forget(keyOf(field));
		kept = undefined;
		editing = field;
	}

	/** The pencil the editor was opened from, where a figure has one in two places. */
	let pencilOn: HTMLElement | undefined;
	const focusOn = (field: string) => {
		(pencilOn?.isConnected ? pencilOn : document.getElementById(`${uid}-e-${field}`))?.focus();
	};

	async function focusBack(field: string) {
		await tick();
		focusOn(field);
	}

	function cancel() {
		const was = editing;
		editing = undefined;
		saveId.done();
		correct.reset();
		if (was) void focusBack(was);
	}

	async function save(edit: RecordEdit, value: string) {
		const change = { recordId: edit.recordId, field: edit.field, value, seen: edit.current };
		const correction = { ...change, id: saveId.for(change) };
		// read before the Save: once it is kept the figure has moved
		const said = changeOf(edit, sheet.title, value);
		if (!corrections.online) {
			// Offline: kept in this browser and sent once when the connection is back, with the figure the screen showed.
			corrections.queue(
				keyOf(edit.field),
				{ to: 'record', correction },
				said.words,
				edit.field === 'value' ? 'the value' : 'the figure',
				said.title
			);
		} else {
			try {
				kept = { field: edit.field, line: keptLine(said, await correct.mutateAsync(correction)) };
			} catch {
				return; // the field stays open and says why
			}
			corrections.taken(keyOf(edit.field));
		}
		saveId.done();
		editing = undefined;
		void focusBack(edit.field);
	}

	/** What a correction of the value came to, said in a word by the value itself: on a phone its row is in the sheet at the
	 * foot of the screen, out of sight. */
	const valueTold = $derived.by<Told | undefined>(() => {
		const field = sheet.valueEdit?.field;
		if (field === undefined || field === editing) return undefined;
		if (corrections.waiting(keyOf(field))) return 'waiting';
		const settled = corrections.result(keyOf(field));
		if (settled && 'refused' in settled) return 'refused';
		return (settled?.line ?? (!sheet.saved && kept?.field === field)) ? 'saved' : undefined;
	});
	const editIn = (stats: readonly Stat[]) => stats.find((s) => s.edit && s.edit.field === editing)?.edit;
	/** "Sent at 10:09, when you were back online", for a correction that waited; "Saved" otherwise. */
	const headOf = (fields: readonly string[]) =>
		fields.map((f) => corrections.head(keyOf(f))).find((h) => h !== 'Saved') ?? 'Saved';
	const statFields = (stats: readonly Stat[]) => stats.flatMap((s) => (s.edit ? [s.edit.field] : []));

	/** The viewer over the page (MA-148, the pick A): Open shows it at once and asks the api once, a logged opening;
	 * Download asks again with `from: "download"` and follows the attachment it answers through a hidden link. */
	const parts: ViewerParts = {
		ask: (documentId, from) => openDocument(appSession().api, documentId, from),
		save: (url, name) => {
			saveLink(url, name, document);
		},
		now: () => new Date()
	};
	const viewer = new FileViewerState(parts);
	/** What every mark on the sheet opens (MA-463). */
	const files = $derived<KeptFiles>({
		record: sheet.title,
		rows: sheet.sections.flatMap((x) => (x.kind === 'files' ? x.rows : [])),
		parts,
		open: (file: ViewerFile, opener: HTMLElement) => {
			viewer.open(file, opener);
		}
	});
	provideKeptFiles(() => files);

	/** Copy beside the account number (MA-452): "Copied" for a moment; its timer goes with the sheet. */
	const copier = new CopyState(browserCopy());
	$effect(() => () => {
		copier.dispose();
	});

	/** Read from opens its kept file in the viewer, named as the Files section names it (MA-452). */
	function openFrom(documentId: string, row: KeyDetail, trigger: HTMLElement) {
		const file = files.rows.find((f) => f.id === documentId);
		viewer.open(
			(file && fromRow(files, file, row.edit?.field)) ?? {
				id: documentId,
				name: row.value,
				note: '',
				record: sheet.title
			},
			trigger
		);
	}
	const detailFields = (rows: readonly KeyDetail[]) => rows.flatMap((r) => (r.edit ? [r.edit.field] : []));

	/** A debt's page as the range and the islands (MA-496). Asked for once for each way it can be drawn: a correction that
	 * leaves the way as it was changes nothing that is open. */
	const way = $derived.by(() => {
		if (!sheet.drawn) return undefined;
		const { draw } = sheet.drawn;
		return draw.kind === 'card' ? draw.kind : draw.way;
	});
	const debt = $derived(
		way === undefined ? undefined : import('#lib/components/debts/loan/open.ts').then((m) => m.openDebt(way))
	);
</script>

{#snippet value()}
	<CountUp fig={sheet.value} count={!counted.once}><Money fig={sheet.value} /></CountUp>
{/snippet}

{#snippet acts(where: 'top' | 'low')}
	{#if sheet.admin}
		<div class="acts {where}">
			<button
				type="button"
				class="mp-btn mp-btn-tinted min-h-11"
				onclick={() => {
					shell.openChat(sheet.update);
				}}
			>
				<SquarePen class="lc lc-s" aria-hidden="true" />Update<span class="sr-only"> {sheet.title}</span>
			</button>
		</div>
	{/if}
{/snippet}

<!-- what a corrected figure's row keeps: it waits to be sent, or its saved line from the service's answer; a sheet whose
     document carries its own (`saved`) shows that one -->
{#snippet rowsKeep(fields: readonly string[])}
	{#each fields as f (f)}<Waiting key={keyOf(f)} />{/each}
	{#if kept && !sheet.saved && kept.field !== editing && fields.includes(kept.field)}<SavedLine
			saved={kept.line}
		/>{/if}
{/snippet}

{#snippet inPlace(edit: RecordEdit)}
	<Editor
		edit={fromRecord(edit, sheet.title, edit === sheet.valueEdit ? edit.sub : undefined)}
		error={refused}
		busy={correct.isPending}
		onSave={(v: string) => void save(edit, v)}
		onCancel={cancel}
	/>
{/snippet}

{#snippet statValue(s: Stat)}
	{#if s.fig}<Money fig={s.fig} />{:else}{s.text}{/if}
{/snippet}

<!-- the file a detail was read from, beside it (MA-466) -->
{#snippet from(label: string, source: RowSource | undefined)}
	{#if source}<SourceMark {source} day={label} small />{/if}
{/snippet}

{#snippet pencil(st: Stat)}
	{#if st.edit}
		{@const field = st.edit.field}
		<EditFigure
			id="{uid}-e-{field}"
			label="Correct {st.label}"
			open={editing === field}
			onclick={() => {
				open(field);
			}}
		>
			{@render statValue(st)}
		</EditFigure>
	{:else}
		{@render statValue(st)}
	{/if}
	{@render from(st.label, st.source)}
{/snippet}

{#snippet editorIn(stats: readonly Stat[], i: number)}
	{@const edit = editIn(stats)}
	{#if edit}
		<Editor
			edit={fromRecord(edit, sheet.title, stats.find((st) => st.edit === edit)?.note)}
			error={refused}
			busy={correct.isPending}
			onSave={(v: string) => void save(edit, v)}
			onCancel={cancel}
		/>
	{/if}
	{@render rowsKeep(statFields(stats))}
	{#if sheet.saved?.at === 'section' && sheet.saved.section === i && !edit}<SavedLine
			saved={sheet.saved}
			head={headOf(statFields(stats))}
		/>{/if}
{/snippet}

{#snippet sectionHead(title: string, aside: string, i: number)}
	<div class="ctl">
		<h3 id="{uid}-s{i}" class="mp-hl m-0">{title}</h3>
		<span class="mp-foot mp-ink2">{aside}</span>
	</div>
{/snippet}

{#snippet fileRows(rows: readonly FileRow[])}
	{#each rows as f (fileKey(f))}
		{#if opensFile(f)}
			{@const file = fromRow(files, f)}
			<div class="filerow" class:shown={pension}>
				{#if pension && isPhoto(f.name)}
					<!-- the board's picture of an app's graph (MA-471): the file itself opens beside it -->
					<svg class="filepic" viewBox="0 0 44 72" aria-hidden="true">
						<path d="M4 66C12 62 15 58 19 52S28 48 32 42 38 40 41 39" />
					</svg>
				{:else}
					<span class="mp-icontile tl"><FileText class="lc lc-s" aria-hidden="true" /></span>
				{/if}
				<div class="rt">
					<span class="mp-foot mp-w6">{f.name}</span>
					<span class="mp-foot mp-ink2">{f.note}</span>
					{#if f.gave}<span class="mp-foot"><Bits bits={f.gave} /></span>{/if}
				</div>
				<button
					type="button"
					class="mp-btn mp-btn-plain min-h-11"
					data-testid={TestIDs.sheetFileOpen}
					aria-haspopup="dialog"
					onclick={(e) => {
						if (file) viewer.open(file, e.currentTarget);
					}}
				>
					Open<span class="sr-only"> {f.name}</span>
				</button>
			</div>
		{:else}
			<div class="filerow">
				<span class="mp-icontile tl"><FileText class="lc lc-s" aria-hidden="true" /></span>
				<div class="rt">
					<span class="mp-foot mp-w6">{f.name}</span>
					<span class="mp-foot mp-ink2">{f.note}</span>
				</div>
				<button
					type="button"
					class="mp-btn mp-btn-plain"
					onclick={() => {
						shell.openChat(`Open ${f.name}`);
					}}
				>
					Open<span class="sr-only"> {f.name}</span>
				</button>
			</div>
		{/if}
	{/each}
{/snippet}

{#snippet section(s: SheetSection, i: number)}
	{#if s.kind === 'chart'}
		<section class="sec" aria-label="The value over time">
			<LineChart chart={s.chart} large />
		</section>
	{:else if s.kind === 'single'}
		<section class="sec">
			<div class="note4">
				<RecIcon name="chart-line" />
				<div class="nb">
					<span class="mp-sub mp-w6">{s.title}</span>
					<span class="mp-foot mp-ink2">{s.text}</span>
				</div>
			</div>
		</section>
	{:else if s.kind === 'stats'}
		{@const edit = editIn(s.stats)}
		<section class="sec" aria-labelledby={s.title ? `${uid}-s${String(i)}` : undefined}>
			{#if s.title}
				<div class="ctl">
					<h3 id="{uid}-s{i}" class="mp-hl m-0">{s.title}</h3>
					{#if s.aside}<span class="mp-foot mp-ink2">{s.aside}</span>{/if}
				</div>
			{/if}
			<div class="kvg c{s.cols}">
				{#each s.stats as st (st.id)}
					<div>
						<span class="mp-foot mp-ink2">{st.label}</span>
						<span class="mp-hl kvv" class:mp-up={st.up}>
							{@render pencil(st)}
						</span>
						<span class="mp-foot mp-ink2">
							{#if st.edit && editing === st.edit.field}being corrected{:else}<Words text={st.note} />{/if}
						</span>
					</div>
				{/each}
			</div>
			{#if edit}
				<Editor
					edit={fromRecord(edit, sheet.title, s.stats.find((st) => st.edit === edit)?.note)}
					error={refused}
					busy={correct.isPending}
					onSave={(v: string) => void save(edit, v)}
					onCancel={cancel}
				/>
			{/if}
			{@render rowsKeep(statFields(s.stats))}
			{#if sheet.saved?.at === 'section' && sheet.saved.section === i && !edit}<SavedLine
					saved={sheet.saved}
					head={headOf(statFields(s.stats))}
				/>{/if}
			{#if s.note}
				<p class="ftn mp-foot mp-ink2 pp"><RecIcon name={s.noteIcon ?? 'info'} small /><span>{s.note}</span></p>
			{/if}
		</section>
	{:else if s.kind === 'callout'}
		<section class="sec">
			{#if s.tone === 'ask'}
				<h3 class="mp-hl m-0">When it matures</h3>
				<div class="ask4">
					<span class="mp-icontile"><RecIcon name="circle-question-mark" small /></span>
					<div class="flex flex-col gap-1">
						<span class="mp-hl">{s.title}</span>
						<p class="mp-sub pp">{s.text}</p>
					</div>
				</div>
			{:else}
				<div class="note4 warn" role="note">
					<RecIcon name="clock" />
					<div class="nb">
						<span class="mp-sub mp-w6 nt">{s.title}</span>
						<span class="mp-foot">{s.text}</span>
					</div>
				</div>
			{/if}
		</section>
	{:else if s.kind === 'bars'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			<div class="ctl">
				<h3 id="{uid}-s{i}" class="mp-hl m-0">{s.title}</h3>
				<span class="mp-foot mp-ink2">{s.aside}</span>
			</div>
			<Bars years={s.years} label="{s.title}, {s.years[0]?.label ?? ''} to {s.years.at(-1)?.label ?? ''}" />
			<div class="kvg c2">
				{#each s.stats as st (st.id)}
					<div>
						<span class="mp-foot mp-ink2">{st.label}</span>
						<span class="mp-hl">{@render statValue(st)}</span>
						<span class="mp-foot mp-ink2">{st.note}</span>
					</div>
				{/each}
			</div>
			<p class="ftn mp-foot mp-ink2 pp"><RecIcon name="info" small /><span>{s.note}</span></p>
		</section>
	{:else if s.kind === 'whatifs'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			<div class="ctl">
				<h3 id="{uid}-s{i}" class="mp-hl m-0">{s.title}</h3>
				<span class="mp-foot mp-ink2">{s.aside}</span>
			</div>
			<ul class="m-0 flex list-none flex-col p-0">
				{#each s.rows as r (r.id)}
					<li class="li4">
						<span class="mp-icontile tl"><RecIcon name={r.icon} small /></span>
						<div class="rt">
							<span class="mp-sub"><Words text={r.title} /></span>
							<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
							<span class="mp-foot mp-w6 mp-up"><Words text={r.saves} /></span>
						</div>
					</li>
				{/each}
			</ul>
			<p class="ftn mp-foot mp-ink2 pp"><FlaskConical class="lc" aria-hidden="true" /><span>{s.note}</span></p>
		</section>
	{:else if s.kind === 'events'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			<div class="ctl">
				<h3 id="{uid}-s{i}" class="mp-hl m-0">{s.title}</h3>
				<span class="mp-foot mp-ink2">{s.aside}</span>
			</div>
			<DatedRows rows={s.rows} />
			{#if s.history}<History history={s.history} uid="{uid}-h{i}" />{/if}
			{#if s.foot}<p class="ftn mp-foot mp-ink2 pp">
					<RecIcon name="calendar-clock" small /><span>{s.foot}</span>
				</p>{/if}
		</section>
	{:else if s.kind === 'payout'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			{@render sectionHead(s.title, s.aside, i)}
			<div class="mi-pay">
				{#each s.stats as st, k (st.id)}
					{#if k > 0}<span class="mi-sep" aria-hidden="true"></span>{/if}
					<div class="mi-cell">
						<span class="mp-foot mp-ink2">{st.label}</span>
						<span class="mi-big">
							<span class={st.fig ? 'mi-fig' : 'mi-rate'}>{@render pencil(st)}</span>
							<span class="mi-unit">
								{#if st.edit && editing === st.edit.field}being corrected{:else}{st.note}{/if}
							</span>
						</span>
					</div>
				{/each}
			</div>
			{@render editorIn(s.stats, i)}
			<p class="mp-sub pp mi-words"><Words text={s.text} /></p>
			{#if s.foot}<span class="mp-foot mp-ink2"><Words text={s.foot} /></span>{/if}
		</section>
	{:else if s.kind === 'payouts'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			{@render sectionHead(s.title, s.aside, i)}
			<div class="mi-two">
				<div class="mi-cell">
					<span class="mp-hl mi-n">{s.paid}</span>
					<span class="mp-sub"><Money fig={s.soFar} /></span>
				</div>
				<div class="mi-cell mi-r">
					<span class="mp-hl mi-n">{s.toCome}</span>
					<span class="mp-sub"><Money fig={s.ahead} /></span>
				</div>
			</div>
			<PayoutStrip steps={s.steps} done={s.done} years={s.years} aria={s.aria} />
			<div class="kvg c{s.stats.length}">
				{#each s.stats as st (st.id)}
					<div>
						<span class="mp-foot mp-ink2">{st.label}</span>
						<span class="mp-hl kvv">{@render pencil(st)}</span>
						<span class="mp-foot mp-ink2">
							{#if st.edit && editing === st.edit.field}being corrected{:else}<Words text={st.note} />{/if}
						</span>
					</div>
				{/each}
			</div>
			{@render editorIn(s.stats, i)}
		</section>
	{:else if s.kind === 'maturity'}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			{@render sectionHead(s.title, s.aside, i)}
			<div class="mi-back">
				<span class="mp-icontile mi-tile"><Undo2 class="lc lc-s" aria-hidden="true" /></span>
				<div class="nb">
					<span class="mp-hl"><Words text={s.head} /></span>
					<span class="mp-foot mp-ink2"><Words text={s.text} /></span>
				</div>
			</div>
		</section>
	{:else if s.kind === 'details'}
		{@const fields = detailFields(s.rows)}
		{#snippet afterRows()}
			{@render rowsKeep(fields)}
			{#if sheet.saved?.at === 'section' && sheet.saved.section === i && !fields.some((f) => f === editing)}<SavedLine
					saved={sheet.saved}
					head={headOf(fields)}
				/>{/if}
		{/snippet}
		{#if pension}
			<PensionDetails
				{uid}
				index={i}
				title={s.title}
				aside={s.aside}
				rows={s.rows}
				foot={s.foot}
				{editing}
				copy={copier}
				onEdit={open}
				editor={inPlace}
				after={afterRows}
			/>
		{:else}
			<KeyDetails
				{uid}
				index={i}
				title={s.title}
				aside={s.aside}
				rows={s.rows}
				foot={s.foot}
				{editing}
				copy={copier}
				onEdit={open}
				onOpenFile={openFrom}
				editor={inPlace}
				after={afterRows}
			/>
		{/if}
	{:else if s.kind === 'curve'}
		<section class="sec"><BalanceCurve section={s} /></section>
	{:else if s.kind === 'grew'}
		<section class="sec"><GrewCurve section={s} id="{uid}-s{i}" /></section>
	{:else if s.kind === 'one_value'}
		<OneValue section={s} id="{uid}-s{i}" />
	{:else if s.kind === 'income'}
		<PaysIncome section={s} id="{uid}-s{i}" />
	{:else if s.kind === 'went_in'}
		<WentIn section={s} id="{uid}-s{i}" />
	{:else if s.kind === 'returns'}
		<Returns section={s} {uid} {editing} onEdit={open} editor={inPlace} after={rowsKeep} />
	{:else if s.kind === 'ledger'}
		<Ledger section={s} {uid} index={i} {editing} kept={kept?.field} onEdit={open} editor={inPlace} after={rowsKeep} />
	{:else if s.kind === 'inside'}
		<Inside section={s} id="{uid}-s{i}" />
	{:else}
		<section class="sec" aria-labelledby="{uid}-s{i}">
			<div class="ctl">
				<h3 id="{uid}-s{i}" class="mp-hl m-0">{s.title ?? 'Files'}</h3>
				<span class="mp-foot mp-ink2">{s.aside}</span>
			</div>
			{#if s.rows.length > 0}
				{@const few = keptCount(s.rows.length)}
				{@render fileRows(s.rows.slice(0, few))}
				{#if s.rows.length > few}
					<ShowAll title={s.title ?? 'Files'} noun="files" groups={headed(s.rows, (f) => f.under)} rows={fileRows} />
				{/if}
				<p class="ftn mp-foot mp-ink2 pp">
					<Lock class="lc" aria-hidden="true" /><span>
						A file opens with a link that works for five minutes, and the opening is logged.
					</span>
				</p>
			{:else}
				<p class="mp-foot mp-ink2 pp">{s.empty}</p>
			{/if}
		</section>
	{/if}
{/snippet}

{#snippet drawn(some: readonly Part[])}
	{#each some as p (p)}
		{#if p === 'trail'}
			{#if sheet.trail}<SheetTrail trail={sheet.trail} id="{uid}-trail" />{/if}
		{:else}
			{@const s = sheet.sections[p]}
			{#if s}{@render section(s, p)}{/if}
		{/if}
	{/each}
{/snippet}

{#snippet asItWas()}
	<section class="sec">
		<a class="backl" href={resolve(back.href)}><ChevronLeft class="lc" aria-hidden="true" />{back.label}</a>
		<div class="rech">
			<div class="flex min-w-0 flex-col gap-0.5">
				<span class="mp-over mp-ink2">{sheet.over}</span>
				<h2 id="{uid}-t" class="mp-t2 ttl">{sheet.title}</h2>
			</div>
			{@render acts('top')}
		</div>
		<div class="bigr">
			{#if sheet.valueEdit}
				<EditFigure
					id="{uid}-e-value"
					label="Correct the value of {sheet.title}"
					open={editing === 'value'}
					big
					onclick={() => {
						open('value');
					}}
				>
					<span use:moved={sheet.value.amount}>{@render value()}</span>
				</EditFigure>
			{:else}
				<span class="mp-num-l" use:moved={sheet.value.amount}>{@render value()}</span>
			{/if}
			{@render from('The amount', sheet.valueSource)}
			{#if sheet.alt !== undefined || sheet.valueNote !== undefined}
				<span class="mp-sub mp-ink2">
					{#if sheet.alt}<Money
							fig={sheet.alt}
						/>{/if}{#if sheet.alt && sheet.valueNote}&nbsp;·&nbsp;{/if}{sheet.valueNote ?? ''}
				</span>
			{/if}
		</div>
		{#if editing === 'value' && sheet.valueEdit}
			{@const edit = sheet.valueEdit}
			<Editor
				edit={fromRecord(edit, sheet.title, edit.sub)}
				big
				error={refused}
				busy={correct.isPending}
				onSave={(v: string) => void save(edit, v)}
				onCancel={cancel}
			/>
		{/if}
		{@render rowsKeep(['value'])}
		{#if sheet.saved?.at === 'value' && editing !== 'value'}<SavedLine
				saved={sheet.saved}
				head={headOf(['value'])}
			/>{/if}
		{#if sheet.line}<p class="mp-sub pp">
				<Words text={sheet.line} secrets={sheet.secret ? [sheet.secret] : []} />
			</p>{/if}
		{#if sheet.chips.length > 0 || sheet.xirr}
			<div class="chipr">
				{#each sheet.chips as chip (chip.text)}<RecChip {chip} />{/each}
				{#if sheet.xirr}<XirrChip chip={sheet.xirr} />{/if}
			</div>
		{/if}
		{#if sheet.lock}
			<p class="cx-lockn mp-foot pp" data-testid={TestIDs.correctLock}>
				<Lock class="lc lc-s" aria-hidden="true" /><span>{sheet.lock}</span>
			</p>
		{/if}
		{@render acts('low')}
	</section>

	{#if wide}
		<TwoSides>
			{#snippet left()}{@render drawn(sides.left)}{/snippet}
			{#snippet right()}{@render drawn(sides.right)}{/snippet}
		</TwoSides>
	{:else}
		{@render drawn(column)}
	{/if}
{/snippet}

<article class="rec" aria-labelledby="{uid}-t">
	{#if sheet.picture}
		<AssetPage
			{sheet}
			picture={sheet.picture}
			{uid}
			{back}
			{editing}
			copy={copier}
			onEdit={open}
			onCancel={cancel}
			onBack={focusOn}
			onOpenFile={openFrom}
			{value}
			{valueTold}
			editor={inPlace}
			after={rowsKeep}
			files={fileRows}
		/>
	{:else if debt && sheet.drawn}
		{#await debt}
			<RecordShape back={{ href: '/debts', label: back.label }} name={sheet.title} {wide} />
		{:then { Debt, picture }}
			<Debt
				sheet={{ ...sheet, drawn: sheet.drawn }}
				{picture}
				{look}
				{uid}
				{back}
				{editing}
				copy={copier}
				onEdit={open}
				onCancel={cancel}
				onBack={focusOn}
				onOpenFile={openFrom}
				{value}
				editor={inPlace}
				after={rowsKeep}
				files={fileRows}
			/>
		{:catch}
			{@render asItWas()}
		{/await}
	{:else}
		{@render asItWas()}
	{/if}
</article>

<FileViewer {viewer} hidden={privacy.on} />
