<script lang="ts">
	// An asset's own page (MA-501, option 1b, The island through time, picked 1 Jan 2027; docs/design/reviews/MA-501/1b): the
	// thing stands on an island in the day's own sky, its dates on the rim, and the edge of the ground under it is the ruler
	// that turns it from date to date. The large figure is the date's in front, and at rest the record's own. Under it the
	// band of its figures, and under that what happened, what it grew by, its What if, its details and its files; on a phone
	// all of that is the sheet at the foot of the screen. The sheet round this page holds the one editor, what a corrected
	// figure keeps and the viewer of its files (Sheet.svelte). Every length, share and sentence is the api's.
	import { onMount, tick, untrack, type Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import SquarePen from '@lucide/svelte/icons/square-pen';
	import { resolve } from '$app/paths';
	import { moved as moves } from '#lib/components/loading/moved.ts';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import { calm } from '#lib/components/sheets/hands.ts';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Plates from '#lib/components/through/Plates.svelte';
	import Ruler from '#lib/components/through/Ruler.svelte';
	import Scene from '#lib/components/through/Scene.svelte';
	import ShareBar from '#lib/components/through/ShareBar.svelte';
	import { measured } from '#lib/components/through/sizes.ts';
	import Sky from '#lib/components/through/Sky.svelte';
	import { skyHour } from '#lib/components/through/sky.ts';
	import type { PartPlate, Through } from '#lib/components/through/types.ts';
	import { toneFor } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicFact, Picture, TimePair } from '#lib/wealth/picture.ts';
	import type { FileRow, KeyDetail, RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
	import type { Box } from '#lib/world/types.ts';
	import '#lib/styles/isles.css';
	import '#lib/styles/pic-through.css';
	import '#lib/styles/pic-graph.css';
	import { fieldsOf, firstOf, tabOf, type LedgerTab } from '../accounts.ts';
	import Bits from '../Bits.svelte';
	import type { Island, islandOf } from '../island/isle.ts';
	import type { CopyState } from '../key-details.svelte.ts';
	import Money from '../Money.svelte';
	import {
		editsOf,
		editTitle,
		footOf,
		headChips,
		keptIn,
		leftOf,
		partsOf,
		untold,
		type Over
	} from '../picture/page.ts';
	import Opened from '../picture/Opened.svelte';
	import Pop from '../picture/Pop.svelte';
	import RecChip from '../RecChip.svelte';
	import TagChip from '../tags/TagChip.svelte';
	import XirrChip from '../XirrChip.svelte';
	import Columns from './Columns.svelte';
	import { BACK, focusOn, LOWERED, placesOf } from './focus.ts';
	import { IDS } from './ids.ts';
	import Pairs from './Pairs.svelte';
	import {
		hourOf,
		marksOf,
		ofWhat,
		seasonsAt,
		shortOf,
		stepWords,
		thingOf,
		timelineOf,
		titleOf,
		type Told
	} from './press.ts';
	import { ENDS, figuresOf, groundOf, isSmall, padOf, roomOf, type Way } from './room.ts';
	import { Standing } from './standing.svelte.ts';
	import Strip from './Strip.svelte';
	import Under from './Under.svelte';
	import Words from './Words.svelte';

	let {
		sheet,
		picture,
		uid,
		back,
		editing,
		copy,
		onEdit,
		onCancel,
		onBack,
		onOpenFile,
		value,
		valueTold,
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
		copy: CopyState;
		/** Opens a field in the editor, from the pencil pressed where it has two. */
		onEdit: (field: string, from?: HTMLElement) => void;
		onCancel: () => void;
		/** Puts the focus back on a field's pencil. */
		onBack: (field: string) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		value: Snippet;
		/** What the last correction of the value came to. */
		valueTold: Told | undefined;
		/** The one editor. */
		editor: Snippet<[RecordEdit]>;
		/** What corrected fields keep: a correction waiting to be sent, or refused, or its saved line. */
		after: Snippet<[readonly string[]]>;
		files: Snippet<[readonly FileRow[]]>;
	} = $props();

	const shell = useShell();
	const privacy = usePrivacy();
	const page = new PageWidth();
	const main = () => document.getElementById('main');
	$effect(() => page.follow(main()));

	/* ---------- the record ---------- */

	const shown = $derived(privacy.on ? untold(picture) : picture);
	const parts = $derived(partsOf(sheet, shown));
	const tiles = $derived(footOf(shown, parts, privacy.on));
	const whatIf = $derived(privacy.on ? undefined : sheet.trail?.whatIf);
	const time = $derived(timelineOf(sheet, picture));
	const what = $derived(thingOf(sheet));
	const tone = $derived(toneFor(what));
	const one = $derived(time.stops.length === 1);
	const last = $derived(time.stops.length - 1);

	/* ---------- the island: its 3D pictures are many, so they come after the figures ---------- */

	let make = $state.raw<typeof islandOf>();
	onMount(() => {
		void import('../island/isle.ts').then((m) => (make = m.islandOf));
	});
	const island = $derived<Island | undefined>(
		make?.({
			what,
			id: sheet.id,
			time,
			hidden: () => privacy.on,
			...(sheet.form ? { form: sheet.form } : {}),
			...(sheet.where ? { where: sheet.where } : {})
		})
	);

	/* ---------- where it stands ---------- */

	const stand = new Standing(() => ({ time, picture: shown, value: sheet.value, hidden: privacy.on, whatIf }));
	const i = $derived(stand.i);
	const stop = $derived(stand.stop);
	const said = $derived(stand.said);

	// gone near to a part, from its label or from the picture itself: a phone's sheet goes low, so that it is in sight
	$effect(() => {
		if (stand.near !== null && phone) at = 'low';
	});
	function show(key: string) {
		if (!stand.look(key)) return;
		// the label that was pressed has gone: the way back is the next thing to press
		void tick().then(() => {
			focusOn(document, [BACK]);
		});
	}
	/** The way back is going, and the keyboard's place goes on from it. */
	function regain() {
		if (!document.activeElement?.matches(BACK)) return;
		void tick().then(() => {
			focusOn(document, placesOf({ left: stand.left, one, phone }));
		});
	}
	// whichever way it goes: pressed, by Escape, or as the picture is turned back by hand
	$effect.pre(() => {
		if (!stand.home) untrack(regain);
	});

	/** A card narrower than this has little room between the picture and the words beside it. */
	const NARROW = 1000;
	const PARTS: readonly TimePair['tone'][] = ['own', 'owed', 'in', 'grew'];
	const plates = $derived<PartPlate[]>(
		stand.trying
			? []
			: said.pairs
					.filter((p) => PARTS.includes(p.tone))
					.map((p) => ({
						id: p.key,
						part: p.key,
						text: phone || size.width < NARROW ? shortOf(p.label) : p.label,
						// what is still in it is in the thing itself, which stands to the left of what came out
						side: p.key === 'back' ? 'left' : 'right',
						above: true,
						say: `${p.label}. Go near`,
						go: () => {
							show(p.key);
						}
					}))
	);

	/* ---------- how large it all is ---------- */

	let stage = $state<HTMLElement>();
	let tell = $state<HTMLElement>();
	let size = $state.raw<{ width: number; view: number; top: number; words: Box }>({
		width: 0,
		view: 0,
		top: 0,
		words: { l: 0, t: 0, r: 0, b: 0 }
	});
	let at = $state<Height>('low');
	/** What a phone's sheet covers of the screen. */
	let cover = $state(0);

	const phone = $derived(page.width < CARD_FROM);
	const way = $derived<Way>(phone ? 'phone' : 'beside');
	const ground = $derived(groundOf(way, one, time.share !== undefined));
	const room = $derived(roomOf({ way, view: size.view, top: size.top, at, cover, words: size.words.b, ground }));
	const pad = $derived(padOf({ way, width: size.width, ground, words: size.words }));
	/** A phone's sky goes on up behind the page's own heading, to the top of the screen. */
	const lead = $derived(phone ? size.top : 0);
	/** On a small phone, or with the sheet up, only the figure and its name have room over the picture: the sentence is the
	 * sheet's first line. */
	const short = $derived(room.short);
	const small = $derived(isSmall(way, size.view));

	const figure = $derived(
		figuresOf({
			way,
			width: size.width,
			up: phone && (small || at !== 'low'),
			figs: [sheet.value, ...time.stops.map((s) => s.fig)],
			// on a small phone the round way back stands on the figure's own line
			pencil: small || sheet.valueEdit !== undefined,
			hidden: privacy.on
		})
	);

	/** The same box on the sky, which begins higher up than the picture does. */
	const lower = (box: Box): Box => ({ ...box, t: box.t + lead, b: box.b + lead });
	/** The sentence is longer than its two lines over a phone's picture, so the sheet says all of it. */
	let cut = $state(false);

	function measure() {
		const scroller = main();
		if (!stage || !scroller || stage.offsetWidth === 0) return;
		const box = stage.getBoundingClientRect();
		const words = tell?.getBoundingClientRect() ?? box;
		const line = phone ? tell?.querySelector('.ap-line') : null;
		cut = line ? line.scrollHeight > line.clientHeight + 2 : false;
		const now = {
			width: stage.clientWidth,
			view: scroller.clientHeight,
			top: Math.round(box.top - scroller.getBoundingClientRect().top + scroller.scrollTop),
			words: {
				l: Math.round(words.left - box.left),
				t: Math.round(words.top - box.top),
				r: Math.round(words.right - box.left),
				b: Math.round(words.bottom - box.top)
			}
		};
		if (JSON.stringify(now) !== JSON.stringify(size)) size = now;
	}
	$effect(() => {
		const scroller = main();
		if (!stage || !scroller) return;
		return measured([scroller, stage, tell, scroller.querySelector('.mp-pagehead')], measure);
	});
	// another sentence may be as high as the last and longer
	$effect(() => {
		const now = [said.text, short];
		if (now.length) untrack(measure);
	});
	// a phone's sheet comes up: the page goes up under its own heading, so the picture keeps its room
	$effect(() => {
		const to = room.scroll;
		const scroller = main();
		if (!phone || !scroller || size.view === 0) return;
		untrack(() => {
			if (Math.abs(scroller.scrollTop - to) > 1)
				scroller.scrollTo({ top: to, behavior: calm() ? 'instant' : 'smooth' });
		});
	});
	/** Brings the picture into sight again, from a row under it. */
	function up() {
		if (phone) {
			at = 'low';
			// with the row that was pressed under the sheet's edge, the keyboard's place goes on to what is in sight
			void tick().then(() => {
				focusOn(document, LOWERED);
			});
		} else stage?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'instant' : 'smooth' });
	}

	/* ---------- over the page ---------- */

	/** What is open over the page, and what opened it. */
	let over = $state.raw<Over | undefined>();
	let opener: HTMLElement | undefined;
	let root = $state<HTMLElement>();
	/** The figure being corrected over the page: not one in an open list, which is corrected in its own row. */
	const edits = $derived(editsOf(sheet, parts));
	const correcting = $derived(over === undefined ? edits.find((e) => e.field === editing) : undefined);
	/** The last one, whose pencil the focus goes back to once it is closed. */
	let corrected = '';

	const own = $derived(sheet.valueEdit ? [sheet.valueEdit.field] : []);
	const factFields = $derived(
		parts.facts.flatMap((f) => (f.edit && f.edit.field !== sheet.valueEdit?.field ? [f.edit.field] : []))
	);
	const above = $derived([...own, ...factFields]);
	/** Which of an account's two lists is in front, whose rows keep their own lines. */
	let tab = $state<LedgerTab | undefined>();
	const listed = $derived(
		parts.ledger ? firstOf(parts.ledger.section, tabOf(parts.ledger.section, tab)).flatMap(fieldsOf) : []
	);
	const kepts = $derived(keptIn(sheet, parts, above));
	const left = $derived(leftOf(kepts, over?.kind).filter((f) => !listed.includes(f)));

	function correct(field: string, from?: HTMLElement) {
		corrected = field;
		onEdit(field, from);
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
	const titleOfOver = (o: Over): string => {
		if (o.kind === 'note') return o.note.label;
		if (o.kind === 'missing') return 'Not on record';
		if (o.kind === 'files') return parts.files?.section.title ?? 'Files';
		return tiles.find((t) => t.id === o.kind)?.label ?? '';
	};
	const chips = $derived(headChips(sheet));

	function press(f: PicFact) {
		stand.press(f);
		up();
	}
	const seasons = $derived(seasonsAt(time, stand.place, picture.today));
</script>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (e.key !== 'Escape' || e.defaultPrevented || over || correcting) return;
		if (stand.near === null && stand.tried !== undefined) stand.back();
	}}
/>

{#snippet name()}<h2 id="{uid}-t">{sheet.title}</h2>{/snippet}

{#snippet under()}
	<Under {sheet} {stop} resting={stand.resting} beside={stand.beside}>
		{#snippet kept()}{@render after(own)}{/snippet}
	</Under>
{/snippet}

{#snippet tags()}
	{#if sheet.tags !== undefined || chips.length > 0 || sheet.xirr !== undefined}
		<div class="ap-tags">
			{#if sheet.tags}
				<TagChip tags={sheet.tags} which="nature" />
				<TagChip tags={sheet.tags} which="liquidity" />
			{/if}
			{#each chips as chip (chip.text)}<RecChip {chip} />{/each}
			{#if sheet.xirr}<XirrChip chip={sheet.xirr} />{/if}
		</div>
	{/if}
{/snippet}

{#snippet acts()}
	<div class="ap-acts">
		{#if sheet.admin}
			<button
				type="button"
				class="ap-btn main"
				onclick={() => {
					shell.openChat(sheet.update);
				}}
			>
				<SquarePen class="lc" aria-hidden="true" />Update<span class="sr-only"> {sheet.title}</span>
			</button>
		{/if}
		<button
			type="button"
			class="ap-btn"
			data-testid={IDS.ask}
			onclick={() => {
				shell.openChat(sheet.ask);
			}}
		>
			<MessageCircle class="lc" aria-hidden="true" />Ask<span class="sr-only"> about {sheet.title}</span>
		</button>
	</div>
{/snippet}

{#snippet rest()}
	<Strip
		facts={parts.facts}
		{stand}
		title={sheet.title}
		{uid}
		{editing}
		claimed={own}
		onPress={press}
		onEdit={correct}
	/>
	<div class="ap-keep wide">{@render after(factFields)}{@render after(left)}</div>
	<Columns
		{sheet}
		picture={shown}
		{parts}
		{tiles}
		{time}
		here={stand.near === null && stand.tried === undefined ? i : undefined}
		tried={stand.tried}
		near={stand.near}
		{uid}
		{editing}
		claimed={above}
		{copy}
		bind:tab
		onGo={(to: number) => {
			stand.go(to);
			up();
		}}
		onTry={(to: number | undefined) => {
			stand.attempt(to);
		}}
		onOpen={(to: Over, from: HTMLElement) => {
			opener = from;
			over = to;
		}}
		onEdit={correct}
		{onOpenFile}
		{editor}
		{after}
	/>
{/snippet}

{#snippet step(by: -1 | 1)}
	{@const to = time.stops[i + by]}
	<button
		type="button"
		class="ap-step {by < 0 ? 'before' : 'next'}"
		aria-label={stepWords(time, i + by)}
		aria-disabled={to === undefined}
		data-testid={by < 0 ? IDS.before : IDS.next}
		onclick={() => {
			if (to) stand.go(i + by, 420);
		}}
	>
		{#if by < 0}<ChevronLeft class="lc" aria-hidden="true" />{:else}<ChevronRight class="lc" aria-hidden="true" />{/if}
	</button>
{/snippet}

<div
	class="ap isl-{tone} {way}"
	class:near={stand.near !== null}
	class:short
	class:small
	style:--fig="{figure}px"
	data-testid={TestIDs.picture}
	bind:this={root}
>
	<div class="ap-stage" style:height="{room.stage}px" bind:this={stage}>
		<div class="ap-frame" style:height="{room.height}px">
			<div class="ap-air" style:top="{-lead}px">
				<Sky
					hour={stand.sun === undefined ? hourOf(time, stand.place) : skyHour(stand.sun)}
					season={seasons.season}
					next={seasons.next}
					turned={seasons.turned}
					along={last > 0 ? stand.place / last : 0}
					{ground}
					beside={way === 'beside'}
					{lead}
					words={[lower(size.words), { l: 0, t: 0, r: size.width, b: lead }]}
				>
					{#if island && size.width > 0}
						<Scene
							subject={island}
							label="The picture of {sheet.title}"
							hidden={privacy.on}
							pad={{ ...pad, top: (pad.top ?? 0) + lead }}
							lit={stand.near === null ? null : [stand.near]}
							bind:near={stand.near}
							onready={(made: Through | null) => {
								// as the page closes its record may have gone already: nothing is worked out from it then
								stand.ready(made, made ? island : undefined);
							}}
						>
							<Plates
								items={plates}
								through={stand.through}
								keep={() => [lower(size.words)]}
								hide={stand.near !== null || short}
							/>
						</Scene>
					{/if}
				</Sky>
			</div>
			<div class="ap-dial" style:height="{ground}px">
				{#if one}
					{#if time.share}
						<ShareBar
							part={time.share.share}
							mine={{ label: ofWhat(time.share.of), short: 'This one' }}
							rest={{
								label: `The other ${String(time.share.count - 1)}`,
								short: 'The others',
								...(time.share.others ? { fig: time.share.others } : {})
							}}
							pad={phone ? 30 : 96}
						/>
					{/if}
				{:else}
					<Ruler
						max={last}
						at={stand.place}
						today={time.today}
						marks={marksOf(time, phone)}
						scale={time.stops.map((s) => s.at)}
						from={0}
						to={1}
						{...time.flows ? { flows: time.flows.map((f) => ({ at: f.at, out: f.way === 'out' })) } : {}}
						label="The dates of {sheet.title}"
						valuetext={(to: number) => {
							const s = time.stops[to];
							return s ? titleOf(s) : '';
						}}
						pad={ENDS[way]}
						roomy={!phone}
						onmove={(to: number, ms: number) => {
							if (ms > 0) stand.go(to, ms);
							else stand.track(to);
						}}
					/>
					{@render step(-1)}{@render step(1)}
				{/if}
			</div>
			{#if !phone}
				<a class="ap-pill ap-back" href={resolve(back.href)}>
					<ChevronLeft class="lc" aria-hidden="true" />{back.label}
				</a>
			{/if}
			<div class="ap-tell" bind:this={tell}>
				{#if !phone}
					<header>
						<span>{sheet.over}</span>
						{@render name()}
					</header>
				{/if}
				<div class="ap-words" use:moves={sheet.value.amount}>
					<Words
						{said}
						edit={stand.home ? undefined : sheet.valueEdit}
						{uid}
						title={sheet.title}
						{editing}
						rested={stand.rested}
						back={stand.home}
						{short}
						told={phone ? valueTold : undefined}
						onEdit={correct}
						onBack={() => {
							stand.back();
							regain();
						}}
					/>
				</div>
				{#if !phone}
					<Pairs pairs={said.pairs} {time} />
					{@render under()}
					{@render tags()}
					{@render acts()}
				{/if}
			</div>
		</div>
	</div>

	<p class="sr-only" aria-live="polite">
		{#if stand.aloud}{said.name}. {#if said.fig}<Money fig={said.fig} />.{/if}
			<Bits bits={said.text} />{/if}
		{copy.said}
	</p>

	{#if phone}
		<Stand
			bind:height={at}
			label={sheet.title}
			{tone}
			class="ap-sht isl-{tone}"
			onheight={(px: number) => {
				cover = px;
			}}
			onswipe={(by: number) => {
				stand.go(i + by, 420);
			}}
		>
			{#snippet head()}
				<div class="ap-head" class:low={at === 'low'} class:small>
					{@render name()}
					<b>{@render value()}</b>
					{#if sheet.sub}<span>{sheet.sub}</span>{/if}
				</div>
			{/snippet}
			{#snippet body()}
				<div class="ap-body adp">
					{#if (short || cut) && said.text.length > 0}<p><Bits bits={said.text} /></p>{/if}
					<Pairs pairs={said.pairs} {time} />
					{@render under()}
					{@render acts()}
					{@render tags()}
					{@render rest()}
				</div>
			{/snippet}
		</Stand>
	{:else}
		{@render rest()}
	{/if}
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
		title={titleOfOver(over)}
		back={() => {
			(opener?.isConnected ? opener : root?.querySelector<HTMLElement>('.ap-tile'))?.focus({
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
		/>
	</Pop>
{/if}
