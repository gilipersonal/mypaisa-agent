/** What stands round the picture on an asset's page, and where (MA-489, 1a): which section of the sheet each part comes
 * from, what a phone leaves out, and how many tiles share a row so that no row ends short. Nothing the page of before
 * let an admin correct, open or read is dropped: what the picture's own figures do not carry has a tile at the foot of
 * the page. No amount is worked out here. No Intl. */
import { maskSaid } from '#lib/privacy/mask.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { PicFact, PicNote, Picture } from '#lib/wealth/picture.ts';
import type {
	DatedRow,
	FileRow,
	KeyDetail,
	RecChip,
	RecordEdit,
	RecordSheet,
	RowSource,
	SheetSection,
	Stat,
	XirrChip
} from '#lib/wealth/records.ts';
import type { SheetTrail } from '#lib/wealth/trail.ts';
import { detailsFoot } from '../key-details.svelte.ts';

/* ---------- rows that are always full ---------- */

/** How many tiles share each tile's row when `n` go over the fewest rows of at most `max`: spread evenly, the fuller rows
 * first. */
export function even(n: number, max: number): number[] {
	if (n === 0) return [];
	const rows = Math.ceil(n / max);
	const least = Math.floor(n / rows);
	const more = n % rows;
	return Array.from({ length: rows }, (_, i) => least + (i < more ? 1 : 0)).flatMap((k) =>
		Array.from({ length: k }, () => k)
	);
}

/** On a phone two short ones share a row; a long one, or one left over, has its own. */
export function pairs(wide: readonly boolean[]): number[] {
	const out: number[] = [];
	for (let i = 0; i < wide.length; i += 1) {
		if (wide[i] === false && wide[i + 1] === false) {
			out.push(2, 2);
			i += 1;
		} else out.push(1);
	}
	return out;
}

/** A tile's share of its row on a wide page, a middle one and a phone, as its style. */
const spans = (d: readonly number[], m: readonly number[], s: readonly number[]): string[] =>
	d.map((k, i) => `--d:${String(k)};--m:${String(m[i] ?? 1)};--s:${String(s[i] ?? 1)}`);

/** A phone leaves out a figure the picture already says, but never the one way to correct it or to open its file. */
export const leftOut = (f: PicFact): boolean => f.drawn === true && !f.edit && !f.source && !f.href;

const LONG = 20;
/** A figure whose words, or what stands beside them, need the phone's whole width. */
const isWide = (f: PicFact): boolean => f.href !== undefined || (f.text?.length ?? 0) > LONG;

export function factSpans(facts: readonly PicFact[]): string[] {
	const phone = pairs(facts.filter((f) => !leftOut(f)).map(isWide));
	let at = 0;
	const s = facts.map((f) => (leftOut(f) ? 1 : (phone[at++] ?? 1)));
	// six stand in one row where the card is widest, for a second row is what would push the rest off a laptop's screen
	const wide = even(facts.length, facts.some((f) => f.href !== undefined) ? 5 : 6);
	return spans(even(facts.length, 5), even(facts.length, 3), s).map((t, i) => `--w:${String(wide[i] ?? 1)};${t}`);
}

/** The first detail stands alone on a phone, where the rest wait behind one press. */
export function detailSpans(rows: readonly KeyDetail[]): string[] {
	const wide = rows.slice(1).map((r) => r.value.length > 27 || r.private === true || r.source !== undefined);
	return spans(even(rows.length, 5), even(rows.length, 3), rows.length > 0 ? [1, ...pairs(wide)] : []);
}

const BRIEF = 16;
const isBrief = (t: FootTile): boolean => t.brief === true && t.fig === undefined && t.title.length <= BRIEF;
/** Three share the last row of a phone where the last would stand alone under two, and each is a word or two. */
function footPairs(tiles: readonly FootTile[]): number[] {
	const phone = pairs(tiles.map((t) => t.fig !== undefined));
	const end = tiles.slice(-3);
	return phone.slice(-3).join() === '2,2,1' && end.every(isBrief) ? [...phone.slice(0, -3), 3, 3, 3] : phone;
}

export function footSpans(tiles: readonly FootTile[]): string[] {
	const n = tiles.length;
	return spans(even(n, n === 4 ? 4 : 3), even(n, 2), footPairs(tiles));
}

/* ---------- the head ---------- */

/** The chip that said how soon it is money, which the two tags now say: "Locked until 57", "Matures April 2030". */
const saysWhen = (c: RecChip): boolean => c.icon === 'lock' || c.icon === 'droplet' || /^Matur(?:es|ed)\b/.test(c.text);

export function headChips(sheet: Pick<RecordSheet, 'chips' | 'tags'>): RecChip[] {
	return sheet.tags ? sheet.chips.filter((c) => !saysWhen(c)) : sheet.chips;
}

/** The record's XIRR; an account's is on its returns, whose working says how it came. */
export function xirrOf(sheet: RecordSheet): XirrChip | undefined {
	if (sheet.xirr) return sheet.xirr;
	const cell = find(sheet, 'returns')?.section.cells.find((c) => c.id === 'xirr');
	if (!cell?.chip) return undefined;
	const { chip, text } = cell;
	return { ...chip, text: text !== undefined && /\d/.test(text) ? `XIRR ${text}` : `XIRR · ${chip.text}` };
}

/* ---------- the sheet's sections, by what they are ---------- */

type Kind = SheetSection['kind'];
type Of<K extends Kind> = Extract<SheetSection, { kind: K }>;
export interface At<K extends Kind> {
	section: Of<K>;
	index: number;
}

export function find<K extends Kind>(sheet: Pick<RecordSheet, 'sections'>, kind: K): At<K> | undefined {
	const index = sheet.sections.findIndex((s) => s.kind === kind);
	const section = sheet.sections[index];
	return section ? { section: section as Of<K>, index } : undefined;
}

/** A section drawn as the picture where the api sends no drawing: the record is only its graph, its one value or the
 * income it will pay. */
const LEADS = ['one_value', 'income', 'grew', 'curve', 'went_in', 'chart'] as const;
export type Lead = At<(typeof LEADS)[number]>;

function leadOf(sheet: RecordSheet): Lead | undefined {
	for (const kind of LEADS) {
		const at = find(sheet, kind);
		if (at) return at;
	}
	return undefined;
}

export interface Details {
	index: number;
	title: string;
	/** What is on record, in the order it is drawn; `off` is not on record yet. */
	on: KeyDetail[];
	off: KeyDetail[];
	foot?: string | undefined;
	/** The file they were read from, where it is among the record's files below and not a detail of its own. */
	from?: string | undefined;
}

/** The number first, then who and where; the scheme, the nominee and the two days last. */
const LAST: Partial<Record<string, number>> = { scheme: 1, nominee: 2, opened: 3, matures: 3 };
const rank = (r: KeyDetail): number => (r.private === true ? -1 : (LAST[r.id] ?? 0));

/** The figure round the picture that a detail says again: the same thing with the same words, or the same amount. */
const same = (f: PicFact, r: KeyDetail): boolean =>
	(f.label === r.label || f.id === r.id) &&
	(r.fig ? f.fig?.amount === r.fig.amount && f.fig.currency === r.fig.currency : f.text === r.value);

/** Whether figure `f` stands for detail `r`, which is then said once: it has the detail's pencil and its file. */
const standsFor = (f: PicFact, r: KeyDetail): boolean =>
	r.blank !== true &&
	same(f, r) &&
	(r.edit === undefined || r.edit.field === f.edit?.field) &&
	(r.source === undefined || f.source !== undefined);

/** A figure that a detail says again takes the pencil and the file it has none of. */
function withDetail(f: PicFact, rows: readonly KeyDetail[]): PicFact {
	const r = rows.find((d) => d.blank !== true && same(f, d));
	const edit = f.edit ?? r?.edit;
	const source = f.source ?? r?.source;
	return { ...f, ...(edit ? { edit } : {}), ...(source ? { source } : {}) };
}

function detailsOf(sheet: RecordSheet, facts: readonly PicFact[], files: readonly FileRow[]): Details | undefined {
	const at = find(sheet, 'details');
	if (!at) return undefined;
	const { rows, title, foot } = at.section;
	const from = rows.find(
		(r) => r.id === 'read_from' && r.blank !== true && files.some((f) => f.id != null && f.id === r.documentId)
	);
	return {
		index: at.index,
		title,
		on: rows
			.filter((r) => r.blank !== true && r !== from && !facts.some((f) => standsFor(f, r)))
			.sort((a, b) => rank(a) - rank(b)),
		off: rows.filter((r) => r.blank === true),
		foot,
		from: from?.value
	};
}

export interface Parts {
	/** The figures round the picture; a graph has its own strip in their place. */
	facts: PicFact[];
	lead?: Lead | undefined;
	details?: Details | undefined;
	events?: At<'events'> | undefined;
	files?: At<'files'> | undefined;
	returns?: At<'returns'> | undefined;
	ledger?: At<'ledger'> | undefined;
	inside?: At<'inside'> | undefined;
	wentIn?: At<'went_in'> | undefined;
	notes: PicNote[];
	/** Figures an admin may correct that nothing round the picture carries. */
	others: Stat[];
	/** The steps from what went in to what is there now, where one was read from a file nothing else on the page opens. */
	trail?: SheetTrail | undefined;
}

const statsIn = (sheet: RecordSheet): Stat[] =>
	sheet.sections.flatMap((s) => (s.kind === 'stats' || s.kind === 'payout' || s.kind === 'payouts' ? s.stats : []));

const fileOf = (s: RowSource | undefined): string | undefined => (s?.kind === 'file' ? s.file : undefined);

/** Whether a step of the trail was read from a file that no figure, detail or event on the page opens. */
function strayFile(sheet: RecordSheet, facts: readonly PicFact[], files: readonly FileRow[]): boolean {
	const details = find(sheet, 'details')?.section.rows ?? [];
	const history = sheet.sections.flatMap((s) =>
		s.kind === 'events' || s.kind === 'ledger'
			? ((s.kind === 'events' ? s.history : s.payments?.history)?.years.flatMap((y) => y.rows) ?? [])
			: []
	);
	const opened = new Set([
		...files.map((f) => f.id ?? undefined),
		...[...facts, ...details, ...history].map((r) => fileOf(r.source)),
		fileOf(sheet.valueSource)
	]);
	const rows = sheet.trail?.steps?.flatMap((s) => s.rows) ?? [];
	return rows.some((r) => fileOf(r.source) !== undefined && !opened.has(fileOf(r.source)));
}

/** The one figure the strip beside a pension's graph says that a detail may say too: what it may pay later. */
const STRIP = 'later';

export function partsOf(sheet: RecordSheet, picture: Picture): Parts {
	const graph = picture.draw?.kind === 'graph';
	const rows = find(sheet, 'details')?.section.rows ?? [];
	const said = picture.facts ?? [];
	const round = graph ? [] : said.map((f) => withDetail(f, rows));
	// one figure that the picture already says is no row of its own
	const facts = round.every((f) => round.length === 1 && leftOut(f)) ? [] : round;
	const files = find(sheet, 'files');
	const kept = files?.section.rows ?? [];
	const details = detailsOf(sheet, graph ? said.filter((f) => f.id === STRIP) : facts, kept);
	const returns = find(sheet, 'returns');
	const lead = picture.draw ? undefined : leadOf(sheet);
	const wentIn = find(sheet, 'went_in');
	const inside = find(sheet, 'inside');
	const carried = new Set(
		[
			sheet.valueEdit,
			...facts.map((f) => f.edit),
			...[...(details?.on ?? []), ...(details?.off ?? [])].map((r) => r.edit),
			...(returns?.section.cells ?? []).map((c) => c.edit)
		].map((e) => e?.field)
	);
	const asks = sheet.sections.flatMap((s) => (s.kind === 'callout' && s.tone === 'ask' ? [s] : []));
	return {
		facts,
		lead,
		details,
		events: find(sheet, 'events'),
		files,
		returns,
		ledger: graph ? undefined : find(sheet, 'ledger'),
		// the strip beside a graph lists what is inside; an account with nothing on record there still says so
		inside: graph && (inside?.section.rows.length ?? 0) > 0 ? undefined : inside,
		wentIn: wentIn && wentIn.index !== lead?.index ? wentIn : undefined,
		notes: picture.notes ?? asks.map((s) => ({ label: 'When it matures', title: s.title, text: [{ text: s.text }] })),
		others: statsIn(sheet).filter((s) => s.edit && !carried.has(s.edit.field)),
		trail: strayFile(sheet, facts, kept) ? sheet.trail : undefined
	};
}

/** Every figure corrected in the pop-up over the page, by its field: the value, the figures round the picture and the
 * details on record. What a list holds is corrected in its own row. */
export function editsOf(sheet: RecordSheet, parts: Parts): RecordEdit[] {
	return [sheet.valueEdit, ...parts.facts.map((f) => f.edit), ...(parts.details?.on ?? []).map((r) => r.edit)].filter(
		(e) => e !== undefined
	);
}

/** The fields each list over the page corrects, by what opens it; the details on record are with those that are not. */
export type Kept = Record<'missing' | 'returns' | 'others' | 'ledger', string[]>;

/** A field in `above` has its line there already, and no field is in two lists. */
export function keptIn(sheet: Pick<RecordSheet, 'sections'>, parts: Parts, above: readonly string[]): Kept {
	const seen = new Set(above);
	const once = (edits: readonly (RecordEdit | undefined)[]): string[] =>
		edits.flatMap((e) => {
			if (!e || seen.has(e.field)) return [];
			seen.add(e.field);
			return [e.field];
		});
	const book = find(sheet, 'ledger')?.section;
	const rows = [
		...(book?.payments?.runs ?? []),
		...(book?.payments?.history?.years.flatMap((y) => y.rows) ?? []),
		...(book?.balances.rows ?? [])
	];
	return {
		missing: once([...(parts.details?.on ?? []), ...(parts.details?.off ?? [])].map((r) => r.edit)),
		returns: once((parts.returns?.section.cells ?? []).map((c) => c.edit)),
		others: once(parts.others.map((s) => s.edit)),
		ledger: once(rows.flatMap((r) => (r.edits ? [r.edits.amount, r.edits.day] : [])))
	};
}

/** The fields whose lines the page itself keeps, so that a correction that waits, or was refused, is never out of sight:
 * all but those of the list that is `open`, which keeps its own. */
export const leftOf = (kept: Kept, open: Over['kind'] | undefined): string[] =>
	Object.entries(kept).flatMap(([list, fields]) => (list === open ? [] : fields));

/** With amounts hidden, neither the sentence nor the figure that sets what is owned against what is owed, and the quiet
 * line where the one at rest would. */
export function untold(picture: Picture): Picture {
	const kept = <T extends { apart?: boolean }>(some: readonly T[] | undefined) => some?.filter((x) => x.apart !== true);
	const { says, facts, quiet, ...rest } = picture;
	const said = says?.flatMap(({ quiet: still, ...say }) =>
		say.apart !== true ? [say] : still === undefined ? [] : [{ key: say.key, text: still }]
	);
	return { ...rest, rest: quiet ?? rest.rest, says: said ?? [], facts: kept(facts) ?? [] };
}

/* ---------- the foot ---------- */

/** What a tile at the foot opens over the page. */
export type Over =
	| { kind: 'note'; note: PicNote }
	| {
			kind: 'events' | 'asks' | 'missing' | 'files' | 'returns' | 'ledger' | 'inside' | 'went_in' | 'others' | 'trail';
	  };

export interface FootTile {
	id: string;
	label: string;
	title: string;
	/** Beside its title: the newest event's amount. */
	fig?: Fig | undefined;
	sub: Bit[];
	/** On a phone its title says enough, so its label goes with its line. */
	brief?: boolean;
	/** The part of the picture it lights; it opens `over` otherwise. */
	lights?: string | undefined;
	over: Over;
}

const words = (text: string): Bit[] => (text === '' ? [] : [{ text }]);
const plain = (bits: readonly Bit[]): string => bits.map((b) => b.text ?? '').join('');

/** How many of the asks the drawing itself offers, from the first: a piece missing each, or where a matured one went. */
function asksDrawn(draw: Picture['draw']): number {
	if (draw?.kind === 'slice') return Infinity;
	return draw?.kind === 'term' && draw.since !== undefined ? 1 : 0;
}

/** What the section drawn as the picture says under itself, and what it already offers to send in the chat. */
function leadWords(lead: Lead | undefined): { text?: string | undefined; ask?: string | undefined } {
	const s = lead?.section;
	if (s?.kind === 'one_value') return { text: s.note, ask: s.ask };
	if (s?.kind === 'went_in') return { text: s.text, ask: s.ask };
	return s?.kind === 'income' ? { text: s.note } : {};
}

/** "Account number, Held with and 6 more". */
export function named(names: readonly string[], most = 2): string {
	if (names.length <= most + 1) return names.join(', ');
	return `${names.slice(0, most).join(', ')} and ${String(names.length - most)} more`;
}

/** "Payout · Wed 2 Dec 2026" as what it was and its day. */
export function eventWords(title: string): [what: string, day: string] {
	const at = title.indexOf(' · ');
	return at < 0 ? [title, ''] : [title.slice(0, at), title.slice(at + 3)];
}

/** Dated rows with their amounts and their numbers of shares hidden, for the list that draws them. */
export const hush = (rows: readonly DatedRow[]): DatedRow[] =>
	rows.map((r) => ({ ...r, note: maskSaid(r.note, true) }));

/** "The account number shows in full to everyone who can open this record" under "Shown in full", which it need not say. */
const inFull = (text: string): string => text.replace(/^The [\w ]+ shows in full to /, 'To ');

/** "No files yet. A statement sent in the chat is kept with this record." as its first sentence and the rest. */
function firstSentence(text: string): [first: string, rest: string] {
	const at = text.indexOf('. ');
	return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 2)];
}

export function footOf(picture: Picture, parts: Parts, masked: boolean): FootTile[] {
	const led = leadWords(parts.lead);
	const notes = parts.notes.filter((n) => led.text === undefined || plain(n.text) !== led.text);
	const tiles: FootTile[] = notes.map((note, i) => ({
		id: `note:${String(i)}`,
		label: note.label,
		title: note.title,
		sub: note.text,
		over: { kind: 'note', note }
	}));
	const { details, events, files, returns, ledger, inside, wentIn, others, trail } = parts;

	const first = events?.section.rows[0];
	if (events && first) {
		const { rows, history, title, aside } = events.section;
		const [what, day] = eventWords(first.title);
		const many = rows.length > 1 || history !== undefined;
		tiles.push({
			id: 'events',
			label: `${title} · ${/^(\d+) events?$/.exec(aside)?.[1] ?? aside}`,
			title: what,
			fig: first.fig,
			sub: words([day, first.note].filter(Boolean).join(' · ')),
			lights: many ? undefined : picture.event,
			over: { kind: 'events' }
		});
	}
	if (returns) {
		const gain = returns.section.cells.find((c) => c.id === 'gain');
		tiles.push({
			id: 'returns',
			label: 'Returns',
			title: 'Gain and XIRR',
			// a graph's columns already say the gain
			fig: picture.draw?.kind === 'graph' ? undefined : gain?.fig,
			sub: words(gain?.text ?? 'with what went in and what came out'),
			brief: true,
			over: { kind: 'returns' }
		});
	}
	if (ledger) {
		const { title, payments, balances } = ledger.section;
		tiles.push({
			id: 'ledger',
			label: title,
			title: payments?.label ?? balances.label,
			sub: words(payments ? balances.label : ''),
			over: { kind: 'ledger' }
		});
	}
	if (wentIn) {
		const { title, aside, text } = wentIn.section;
		tiles.push({ id: 'went_in', label: title, title: aside, sub: words(text), over: { kind: 'went_in' } });
	}
	if (inside) {
		const { title, rows, empty } = inside.section;
		const [none, why] = firstSentence(empty ?? 'Not on record');
		tiles.push({
			id: 'inside',
			label: title,
			title: rows.length > 0 ? named(rows.map((r) => r.name)) : none,
			sub: words(rows.length > 0 ? (inside.section.aside ?? '') : why),
			over: { kind: 'inside' }
		});
	}
	const asks = (picture.asks ?? []).slice(asksDrawn(picture.draw)).filter((a) => a.ask !== led.ask);
	const ask = asks[0];
	if (ask) {
		const more = asks.length - 1;
		tiles.push({
			id: 'asks',
			label: 'Not on record yet',
			title: ask.title,
			sub: words(more > 0 ? `and ${String(more)} more` : ask.note),
			brief: true,
			over: { kind: 'asks' }
		});
	}
	if (others.length > 0)
		tiles.push({
			id: 'others',
			label: 'Other figures',
			title: named(others.map((s) => s.label)),
			sub: words('to correct'),
			over: { kind: 'others' }
		});
	if (trail)
		tiles.push({
			id: 'trail',
			label: 'Step by step',
			title: trail.title,
			sub: words('each with the file it came from'),
			over: { kind: 'trail' }
		});
	if (details && details.off.length > 0)
		tiles.push({
			id: 'missing',
			label: details.on.length > 0 ? 'Other details' : details.title,
			title: `${String(details.off.length)} not on record`,
			sub: words(named(details.off.map((r) => r.label))),
			brief: true,
			over: { kind: 'missing' }
		});
	else if (details?.foot && details.on.some((r) => r.private === true)) {
		const said = detailsFoot(details.foot, details.on, masked)?.text ?? '';
		const text = words(masked ? said : inFull(said));
		const note = { label: 'The number', title: masked ? 'Hidden with the amounts' : 'Shown in full', text };
		tiles.push({ id: 'number', label: note.label, title: note.title, sub: text, over: { kind: 'note', note } });
	}
	if (files) {
		const { title, rows, empty } = files.section;
		const file = rows[0];
		const [none, why] = firstSentence((empty ?? 'No files yet').replace(/, and opens from here\.$/, '.'));
		tiles.push({
			id: 'files',
			label: `${title ?? 'Files'}${file ? ` · ${String(rows.length)}` : ''}`,
			title: file?.name ?? none,
			sub: file ? (file.gave ?? words(file.note)) : words(why),
			brief: !file,
			over: { kind: 'files' }
		});
	}
	return tiles;
}

/** Where a figure's own page is; an address that is no record's is no link. */
export function pageOf(href: string | undefined): { base: '/assets' | '/debts'; id: string } | undefined {
	const [, base, id] = /^\/(assets|debts)\/([\w-]+)$/.exec(href ?? '') ?? [];
	return base && id ? { base: base === 'assets' ? '/assets' : '/debts', id } : undefined;
}

const lowerFirst = (s: string) => (/^[A-Z]{2}/.test(s) ? s : `${s.charAt(0).toLowerCase()}${s.slice(1)}`);

/** A figure whose name is no noun, as the heading over its editor says it. */
const NAMED: Partial<Record<string, string>> = {
	'Put in': 'what was put in',
	'Bought for': 'what it was bought for',
	Opened: 'the opening day',
	'Opened on': 'the opening day',
	'Matures or ends': 'the day it matures or ends',
	'Held with': 'who it is held with',
	'In the names of': 'whose names it is in',
	'Invested in': 'what it is invested in'
};

/** The heading over the editor: "Correct the balance", or "Add the nominee" where the record has none. What the figure is
 * counted in ("Rate, a year") stays with the field. */
export function editTitle(e: RecordEdit): string {
	const name = e.label.split(', ')[0] ?? e.label;
	return `${e.current === '' ? 'Add' : 'Correct'} ${NAMED[name] ?? `the ${lowerFirst(name)}`}`;
}
