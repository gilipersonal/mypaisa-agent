<script lang="ts">
	// The frame every debt's own page stands in (MA-496; MA-505, d2, picked as the island that is held): the island its
	// record asks for, and round it everything a debt's page has had: its figures with their pencils, its events and every
	// payment, its details, its files, its what-ifs and notes, who may correct it, Update. On a phone the island is the
	// screen and all else is in the sheet at its foot. A figure is corrected over the page in the one editor
	// (`records/Sheet.svelte` keeps it, the saving and the file viewer), and what a corrected one keeps stands under the
	// figures it belongs to. Every length, share and sentence is the api's.
	import { tick, untrack, type Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import { resolve } from '$app/paths';
	import Bars from '#lib/components/records/Bars.svelte';
	import Bits from '#lib/components/records/Bits.svelte';
	import History from '#lib/components/records/History.svelte';
	import type { CopyState } from '#lib/components/records/key-details.svelte.ts';
	import Money from '#lib/components/records/Money.svelte';
	import RecChip from '#lib/components/records/RecChip.svelte';
	import RecIcon from '#lib/components/records/RecIcon.svelte';
	import SourceMark from '#lib/components/records/SourceMark.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import { calm } from '#lib/components/sheets/hands.ts';
	import Over from '#lib/components/sheets/Over.svelte';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import '#lib/styles/isles.css';
	import '#lib/styles/debts-loan.css';
	import '#lib/styles/debts-hold.css';
	import '#lib/styles/debts-tint.css';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { FileRow, KeyDetail, RecordEdit } from '#lib/wealth/records.ts';
	import Details from '../bits/Details.svelte';
	import Events from '../bits/Events.svelte';
	import Head from '../bits/Head.svelte';
	import Missing from '../bits/Missing.svelte';
	import Stats from '../bits/Stats.svelte';
	import { tint } from '../bits/tint.ts';
	import { homeOf } from '../facts.ts';
	import { hideDebt } from '../hide.ts';
	import { lookOf } from '../isle/look.ts';
	import { knownOf, type Known } from '../known.ts';
	import type { DebtLook } from '../parts.ts';
	import { measured } from '../../through/sizes.ts';
	import { skyPaint } from '../../through/sky.ts';
	import { editTitle, noteOf, partsOf, splitYears, toldOf } from './page.ts';
	import { pictured } from '#lib/world/debt-plots.ts';
	import type { DrawnSheet, PictureModule } from './picture.ts';
	import { BESIDE_FROM, roomOf } from './room.ts';
	import { saidOf } from '../card/credit.ts';
	import type { Act, Move } from './story.ts';

	let {
		sheet,
		picture,
		look,
		uid,
		back,
		editing,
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
		sheet: DrawnSheet;
		/** The island and its words, fetched with this one (`open.ts`); none, and the page is whole without it. */
		picture: PictureModule | undefined;
		/** What stands for it on Debts; worked out from the record alone where that page has not been read. */
		look?: DebtLook | undefined;
		uid: string;
		back: { href: '/assets' | '/debts'; label: string };
		editing: string | undefined;
		copy: CopyState;
		onEdit: (field: string, from?: HTMLElement) => void;
		onCancel: () => void;
		onBack: (field: string) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		/** The record's figure as the page draws it, counting up once. */
		value: Snippet;
		editor: Snippet<[RecordEdit]>;
		after: Snippet<[readonly string[]]>;
		files: Snippet<[readonly FileRow[]]>;
	} = $props();

	const shell = useShell();
	const privacy = usePrivacy();
	const page = new PageWidth();
	const main = () => document.getElementById('main');
	$effect(() => page.follow(main()));

	const drawn = $derived(privacy.on ? hideDebt(sheet.drawn) : sheet.drawn);
	const parts = $derived(toldOf(partsOf(sheet), drawn));
	/** A card in credit owes nothing: its figure is said without the minus, everywhere on the page. */
	const credit = $derived(
		drawn.draw.kind === 'card' && drawn.draw.state === 'credit' ? saidOf(sheet.value, '', true).fig : undefined
	);
	const history = $derived(splitYears(parts.events?.history, sheet.drawn));
	const story = $derived(picture?.storyOf({ sheet, drawn, hidden: privacy.on }) ?? undefined);
	// compared by what it says: the page is handed a new sheet with every press, and the island is built again for another one
	const facts = $derived(JSON.stringify(knownOf(sheet)));
	const known = $derived(JSON.parse(facts) as Known);
	let stage = $state<{ turnTo: (move: Move) => void; sweep: (by: 1 | -1) => void }>();

	/* ---------- where things stand ---------- */

	const wide = $derived(page.width >= CARD_FROM);
	let hero = $state<HTMLElement>();
	let size = $state.raw({ width: 0, view: 0, top: 0 });
	let at = $state<Height>('low');
	/** What a phone's sheet covers of the screen. */
	let cover = $state(0);
	const beside = $derived(wide && (size.width === 0 ? page.width : size.width) >= BESIDE_FROM);
	const room = $derived(roomOf({ phone: !wide, beside, view: size.view, top: size.top, at, cover }));

	function measure() {
		const scroller = main();
		if (!hero || !scroller || hero.offsetWidth === 0) return;
		const top = Math.round(
			hero.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
		);
		const now = { width: hero.clientWidth, view: scroller.clientHeight, top };
		if (now.width !== size.width || now.view !== size.view || now.top !== size.top) size = now;
	}
	$effect(() => {
		const scroller = main();
		if (!hero || !scroller) return;
		return measured([scroller, hero, scroller.querySelector('.mp-pagehead')], measure);
	});

	// A phone's sheet at half, or a window too low for the picture: the page goes up under its own heading by as much, so the
	// picture keeps its room, and the picture goes with the sheet's edge from where its ground was. Once for each place to
	// go, so a reader who scrolls back to the heading is left there.
	const upBy = $derived(room.scroll);
	let wasAt: Height = 'low';
	$effect(() => {
		const to = upBy;
		const scroller = main();
		if (wide || !scroller || size.view === 0) return;
		const moved = untrack(() => at) !== wasAt;
		wasAt = untrack(() => at);
		// the picture is only as tall as that once it is drawn again; with the sheet where it was, the page is there at once
		let off = false;
		void tick().then(() => {
			if (!off && Math.abs(scroller.scrollTop - to) > 1)
				scroller.scrollTo({ top: to, behavior: moved && !calm() ? 'smooth' : 'instant' });
		});
		return () => {
			off = true;
		};
	});
	let stood = 0;
	$effect(() => {
		const now = room.height;
		untrack(() => {
			const by = stood - now;
			if (!wide && stood > 0 && Math.abs(by) > 2 && !calm())
				hero
					?.querySelector('.dh-stage')
					?.animate([{ transform: `translateY(${String(by)}px)` }, { transform: 'none' }], {
						duration: 420,
						easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
					});
			stood = now;
		});
	});
	/** What is pressed under the picture turns it, so it is brought back into sight. */
	function shown() {
		if (!wide) {
			at = 'low';
			return;
		}
		const scroller = main();
		if (scroller && scroller.scrollTop > size.top + 60)
			scroller.scrollTo({ top: size.top, behavior: calm() ? 'instant' : 'smooth' });
	}

	let ring = $state.raw<readonly string[]>([]);
	let said = $state('');

	/* ---------- over the page: a figure to correct, what is not on record, the files ---------- */

	let over = $state<'missing' | 'files' | undefined>();
	/** What each shows stays until it has gone from the page. */
	let lists = $state<'missing' | 'files'>('missing');
	const correcting = $derived(editing === undefined ? undefined : parts.edits.find((e) => e.field === editing));
	let corrected = $state.raw<RecordEdit | undefined>();
	$effect.pre(() => {
		if (correcting) corrected = correcting;
	});
	$effect.pre(() => {
		if (over) lists = over;
	});
	let from: HTMLElement | undefined;
	let opener: HTMLElement | undefined;

	const seen = (nodes: readonly (HTMLElement | undefined)[]) => nodes.find((n) => n?.isConnected);
	function edit(field: string, pressed: HTMLElement) {
		from = pressed;
		onEdit(field, pressed);
	}
	function open(what: 'missing' | 'files', pressed: HTMLElement) {
		opener = pressed;
		over = what;
	}

	const mine = $derived(look ?? lookOf(sheet.drawn));
	const tone = $derived(/^c[1-5]$/.test(drawn.tone) ? drawn.tone : 'stone');
	const dyed = $derived(tint({ tone: tone === 'stone' ? 'owed' : tone, nth: mine.nth }));
	/** The second car of a household is a van, as it is on Debts. */
	const { form } = $derived(pictured(mine));
	/** The day's green and the night's amber, which the rock and the swatches beside its figures are in by day and by night. */
	const paint = skyPaint();
	/** "UK · Akash and Mashu, half each": the kind is said by the name. */
	const whose = $derived(sheet.over.split(' · ').slice(1).join(' · '));

	/** The asset it bought, whose own page leads here. */
	const home = $derived(homeOf(sheet.drawn));

	const turnTo = (id: string): (() => void) | undefined => {
		const move = story?.eventAt(id);
		return (
			move &&
			(() => {
				stage?.turnTo(move);
				// on a phone the row goes down with the sheet
				if (!wide) hero?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
			})
		);
	};
</script>

{#snippet chips()}
	{#each sheet.chips as chip (chip.text)}<RecChip {chip} />{/each}
{/snippet}

{#snippet update()}
	{#if sheet.admin}
		<button
			type="button"
			class="dl-btn"
			onclick={() => {
				shell.openChat(sheet.update);
			}}
		>
			<SquarePen class="lc" aria-hidden="true" />Update<span class="sr-only"> {sheet.title}</span>
		</button>
	{/if}
{/snippet}

<!-- to MyPaisa, about this debt: the words wait in the composer -->
{#snippet ask()}
	<button
		type="button"
		class="dl-btn"
		onclick={() => {
			shell.compose(sheet.ask, sheet.title);
		}}
	>
		<MessageCircle class="lc" aria-hidden="true" />Ask<span class="sr-only"> about {sheet.title}</span>
	</button>
{/snippet}

{#snippet buttons()}{@render update()}{@render ask()}{/snippet}

{#snippet act(a: Act, first: boolean)}
	{#if a.does === 'payments' && history}
		<History {history} uid="{uid}-ha" label={a.text} />
	{:else if a.does === 'fill'}
		<button
			type="button"
			class="dl-btn"
			class:field={first}
			aria-haspopup="dialog"
			onclick={(e) => {
				edit(a.field, e.currentTarget);
			}}
		>
			<SquarePen class="lc" aria-hidden="true" />{a.text}
		</button>
	{:else if a.does === 'chat'}
		<button
			type="button"
			class="dl-btn"
			class:field={first}
			onclick={() => {
				shell.compose(a.words, sheet.title);
			}}
		>
			<MessageCircle class="lc" aria-hidden="true" />{a.text}
		</button>
	{/if}
{/snippet}

{#snippet figure()}{#if credit}<Money fig={credit} />{:else}{@render value()}{/if}{/snippet}

{#snippet plainHead()}
	<Head
		over={whose}
		name={sheet.title}
		{figure}
		alt={sheet.alt}
		note={sheet.valueNote}
		sub={story ? undefined : [{ text: sheet.sub }]}
		{wide}
		{chips}
		act={story ? undefined : update}
	/>
{/snippet}

{#snippet stats()}
	{#each parts.stats as s, i (i)}
		{@const fields = s.stats.flatMap((x) => (x.edit ? [x.edit.field] : []))}
		<section class="dl-figures" aria-label={s.title ?? 'The figures'}>
			<Stats stats={s.stats} {uid} {ring} onedit={edit} />
			<div class="dl-kept">{@render after(fields)}</div>
		</section>
	{/each}
{/snippet}

{#snippet notes()}
	{#each parts.notes as n, i (i)}
		<p class="dl-note" class:warn={n.warn}>
			<RecIcon name={n.icon} small /><span>
				{#if n.title}<b>{n.title}.</b>&nbsp;{/if}<Words text={n.text} />
			</span>
		</p>
	{/each}
{/snippet}

{#snippet events()}
	{#if parts.events}
		{@const { title, aside, rows, foot } = parts.events}
		<Events {title} {aside} {rows} {history} {foot} {uid} {ring} goto={turnTo} />
	{/if}
{/snippet}

{#snippet details()}
	{#if home}
		<a class="dl-d go" href={resolve('/assets/[id]', { id: home.id })}>
			<span class="dl-lab">What it is on</span>
			<b>{home.name}</b>
			<span class="dl-d-a"><ChevronRight class="lc" aria-hidden="true" /></span>
		</a>
	{/if}
	{#if parts.details}
		<Details
			rows={parts.details.rows}
			title={parts.details.title}
			{uid}
			{copy}
			claimed={parts.stats.flatMap((s) => s.stats.flatMap((x) => (x.edit ? [x.edit.field] : [])))}
			onedit={edit}
			{onOpenFile}
			onmissing={(pressed: HTMLElement) => {
				open('missing', pressed);
			}}
		/>
		<div class="dl-kept">{@render after(parts.detailFields)}</div>
	{/if}
{/snippet}

{#snippet fileLine()}
	{#if parts.files}
		<button
			type="button"
			class="dl-d go"
			aria-haspopup="dialog"
			data-testid={TestIDs.debtFiles}
			onclick={(e) => {
				open('files', e.currentTarget);
			}}
		>
			<span class="dl-lab">{parts.files.title}</span>
			<b>{parts.files.said}</b>
			<span class="dl-d-a"><Paperclip class="lc" aria-hidden="true" /></span>
		</button>
	{/if}
{/snippet}

<!-- what only some loans have: interest against the loan by year, and what an overpayment would save -->
{#snippet more()}
	{#each parts.bars as s (s.title)}
		<section class="dl-more" aria-label={s.title}>
			<header class="dl-h">
				<h3>{s.title}</h3>
				<span class="dl-lab">{s.aside}</span>
			</header>
			{#if !privacy.on}
				<!-- its columns take their styles from the page's name, which a phone's sheet stands outside of -->
				<div class="adp">
					<Bars years={s.years} label="{s.title}, {s.years[0]?.label ?? ''} to {s.years.at(-1)?.label ?? ''}" />
				</div>
			{/if}
			<Stats stats={s.stats} uid="{uid}-b" cells onedit={edit} />
			<p class="dl-note"><RecIcon name="info" small /><span>{s.note}</span></p>
		</section>
	{/each}
	{#each parts.whatifs as s (s.title)}
		<section class="dl-more" aria-label={s.title}>
			<header class="dl-h">
				<h3>{s.title}</h3>
				<span class="dl-lab">{s.aside}</span>
			</header>
			<ul class="dl-evs">
				{#each s.rows as r (r.id)}
					<li class="dl-ev">
						<span class="mp-icontile tl"><RecIcon name={r.icon} small /></span>
						<div class="dl-ev-t">
							<span class="dl-ev-n"><Words text={r.title} /></span>
							<span class="dl-lab"><Words text={r.note} /></span>
							<b class="mp-up"><Words text={r.saves} /></b>
						</div>
					</li>
				{/each}
			</ul>
			<p class="dl-note"><FlaskConical class="lc lc-s" aria-hidden="true" /><span>{s.note}</span></p>
		</section>
	{/each}
{/snippet}

{#snippet who()}
	{#if sheet.lock}
		<p class="dl-note" data-testid={TestIDs.correctLock}>
			<Lock class="lc lc-s" aria-hidden="true" /><span>{sheet.lock}</span>
		</p>
	{/if}
{/snippet}

{#snippet saidLast()}
	{#if sheet.saved}<div class="dl-kept"><SavedLine saved={sheet.saved} /></div>{/if}
	{#if sheet.valueSource}
		<p class="dl-note"><SourceMark source={sheet.valueSource} day="The amount" /></p>
	{/if}
{/snippet}

<!-- all that stands under the picture, or in a phone's sheet -->
{#snippet under()}
	{@render stats()}
	<div class="dl-two" class:lone={!parts.events}>
		{#if parts.events}<div>{@render events()}</div>{/if}
		<div class="dl-ds">
			{@render details()}
			{@render fileLine()}
			{@render notes()}
			{@render who()}
			{@render saidLast()}
		</div>
	</div>
	{#if parts.bars.length > 0 || parts.whatifs.length > 0}<div class="dl-two even">{@render more()}</div>{/if}
{/snippet}

{#snippet stand(first?: Snippet)}
	<Stand
		bind:height={at}
		label={sheet.title}
		{tone}
		class="dl-sht {dyed}"
		onheight={(px: number) => {
			cover = px;
		}}
		onswipe={(by: 1 | -1) => stage?.sweep(by)}
	>
		{#snippet head()}{@render plainHead()}{/snippet}
		{#snippet body()}
			<div class="dl-bd {dyed}" style={paint}>
				{@render first?.()}
				{@render under()}
				{#if !first}{@render update()}{/if}
			</div>
		{/snippet}
	</Stand>
{/snippet}

<!-- `dl` is the hook the card's own styles take; the delete card has that name too, so nothing here is styled by it -->
<div class="dl dl-page {dyed}" class:phone={!wide} class:beside style={paint} data-testid={TestIDs.debtDrawing}>
	<div class="sr-only">
		<h2 id="{uid}-t">{sheet.title}</h2>
		<p>{sheet.over}. {sheet.sub}.</p>
		<p><Money fig={credit ?? sheet.value} /> {noteOf(sheet, privacy.on)}.</p>
		{#if drawn.end.recorded}<p><Bits bits={drawn.end.say} /></p>{/if}
		{#if sheet.line}<p><Words text={sheet.line} secrets={sheet.secret ? [sheet.secret] : []} /></p>{/if}
	</div>
	<div class="dl-hero" bind:this={hero} style:height={wide ? undefined : `${String(room.hero)}px`}>
		{#if story && picture}
			<picture.Stage
				bind:this={stage}
				{story}
				drawn={sheet.drawn}
				{known}
				{form}
				hidden={privacy.on}
				title={sheet.title}
				{whose}
				{back}
				phone={!wide}
				{beside}
				height={room.height}
				covered={at !== 'low'}
				{chips}
				{buttons}
				{act}
				sheet={stand}
				onrings={(ids: readonly string[]) => {
					ring = ids;
				}}
				onsay={(words: string) => {
					said = words;
				}}
				onlow={shown}
			/>
		{:else if wide}
			<a class="dl-back" href={resolve(back.href)}><ChevronLeft class="lc" aria-hidden="true" />{back.label}</a>
			<div class="dl-bare">{@render plainHead()}</div>
		{:else}{@render stand()}{/if}
	</div>
	{#if wide}{@render under()}{/if}
</div>
<p class="sr-only" role="status">{said}</p>

<Over
	bind:open={
		() => over !== undefined,
		(now: boolean) => {
			if (!now) over = undefined;
		}
	}
	title={lists === 'files' ? (parts.files?.title ?? 'Files') : (parts.details?.title ?? 'Key details')}
	sub={lists === 'files' ? parts.files?.said : `${String(parts.missing.length)} not on record`}
	back={() => {
		// the page may have been laid out anew for another width since, with another button in its place
		const id = opener?.dataset.testid;
		const same = id === undefined ? null : document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
		seen([opener, same ?? undefined])?.focus({ preventScroll: true });
	}}
>
	<div class="dl-over {dyed}">
		{#if lists === 'missing'}
			<Missing rows={parts.missing} foot={parts.details?.foot} onedit={edit} />
		{:else if parts.files}
			{#if parts.files.rows.length > 0}
				{@render files(parts.files.rows)}
				<p class="dl-note">
					<Lock class="lc lc-s" aria-hidden="true" />
					<span>A file opens with a link that works for five minutes, and the opening is logged.</span>
				</p>
			{:else}
				<p class="dl-say">{parts.files.why}</p>
			{/if}
		{/if}
	</div>
</Over>

<Over
	bind:open={
		() => correcting !== undefined,
		(now: boolean) => {
			if (!now && editing !== undefined) onCancel();
		}
	}
	title={corrected ? editTitle(corrected) : ''}
	back={() => {
		const to = seen([from, opener]);
		if (to) to.focus({ preventScroll: true });
		else if (corrected) onBack(corrected.field);
	}}
>
	{#if corrected}<div class="dl-over dl-ed">{@render editor(corrected)}</div>{/if}
</Over>
