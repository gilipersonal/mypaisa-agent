/** What answers a question (MA-502, 2b): the words typed and the marks pressed make one answer, which is the wall of types,
 * one type and its records, what was found, or nothing. Every word must begin a word of the record. Pure: it compares,
 * counts records and puts them in order; an amount is compared to order by size and is never added up. */
import type { Fig } from '#lib/wealth/overview.ts';
import { askedWords, fits, queryOf, slipped, takenFor, wordsIn, type Query } from './letters.ts';
import type { FacetId, FindFacet, FindMark, FindOther, FindRecord, FindSource, FindType, Sort } from './types.ts';

/** Where a word of a record stands: an earlier one says better why it was found. */
const FIELDS = ['name', 'held', 'who', 'where', 'line', 'type', 'when', 'tag', 'sub', 'weak'] as const;
type Field = (typeof FIELDS)[number];

const MONTHS = [
	'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'
]; // prettier-ignore

interface Bit {
	w: string;
	f: Field;
	/** What is said where this is why it was found. */
	why: string;
}
interface Row {
	record: FindRecord;
	bag: readonly Bit[];
}
interface Known {
	type: FindType;
	/** The words of its own name, those that find it, those it shares and those it is only near to. */
	called: readonly string[];
	bag: readonly string[];
	weak: readonly string[];
	near: readonly string[];
}
export interface Index {
	source: FindSource;
	rows: readonly Row[];
	kinds: readonly Known[];
	/** Every word there is to be found. */
	vocab: readonly string[];
}

export const isA = (record: FindRecord, type: FindType): boolean =>
	(type.of === undefined ? record.type : record.sub) === type.id;

const inOne = (words: readonly string[] | undefined): string[] => wordsIn((words ?? []).join(' '));

function known(type: FindType): Known {
	const called = wordsIn(type.name);
	const own = inOne(type.words);
	return {
		type,
		called,
		bag: [...(type.of === undefined ? own : [...called, ...own]), ...inOne(type.narrow)],
		weak: inOne(type.weak),
		near: inOne(type.nearby)
	};
}

function bagOf(record: FindRecord, kind: FindType | undefined, sub: FindType | undefined): Bit[] {
	const { end } = record;
	const month = end?.month === undefined ? '' : (MONTHS[end.month] ?? '');
	const said: [Field, string | undefined, (string | undefined)?][] = [
		['name', record.name],
		['held', record.held],
		['who', [...record.who, record.whose].join(' ')],
		['where', record.where],
		['line', record.line],
		['type', kind?.words.join(' ')],
		['when', end && `${end.year} ${month}`, end?.say],
		...record.tags.map((t): [Field, string, string] => ['tag', t.words, t.say]),
		['sub', sub && [sub.name, ...sub.words].join(' '), sub?.each],
		['weak', sub?.weak?.join(' ')],
		['sub', record.also]
	];
	return said.flatMap(([f, text, why = '']) => wordsIn(text ?? '').map((w) => ({ w, f, why })));
}

export function indexOf(source: FindSource): Index {
	const kinds = [...source.types, ...source.subs].map(known);
	const rows = source.records.map((record) => ({
		record,
		bag: bagOf(
			record,
			source.types.find((t) => t.id === record.type),
			source.subs.find((t) => t.id === record.sub)
		)
	}));
	const vocab = new Set([...rows.flatMap((r) => r.bag.map((b) => b.w)), ...kinds.flatMap((k) => k.bag)]);
	return { source, rows, kinds, vocab: [...vocab] };
}

/* ---------- what it is narrowed to ---------- */

/** What a record has of a way to narrow. */
export function valuesOf(record: FindRecord, f: FacetId): readonly string[] {
	const one = (v: string | undefined) => (v ? [v] : []);
	switch (f) {
		case 'type':
			return [record.type];
		case 'sub':
			return one(record.sub);
		case 'year':
			return one(record.end?.year);
		case 'tag':
			return record.tags.map((t) => t.id);
		case 'who':
			return record.who;
		case 'where':
			return one(record.where);
		case 'held':
			return one(record.held);
	}
}
export const passes = (record: FindRecord, marks: readonly FindMark[]): boolean =>
	marks.every((m) => valuesOf(record, m.f).includes(m.v));

export function labelOf({ source }: Index, f: FacetId, v: string): string {
	if (f === 'year') return v === String(source.year) ? 'This year' : v;
	if (f === 'type') return source.types.find((t) => t.id === v)?.name ?? v;
	if (f === 'sub') {
		const sub = source.subs.find((t) => t.id === v);
		return (sub?.count === 1 ? sub.each : sub?.name) ?? v;
	}
	return source.facets.find((x) => x.id === f)?.values?.find((x) => x.id === v)?.label ?? v;
}

export interface Value {
	id: string;
	label: string;
	count: number;
}
/** What these records have of a way to narrow, and how many have each: only what is there. As many of two go by name, for
 * the records come largest first and would tell whose is worth more. */
export function tally(index: Index, facet: FindFacet, records: readonly FindRecord[]): Value[] {
	const counts = new Map<string, number>();
	for (const r of records) for (const v of valuesOf(r, facet.id)) counts.set(v, (counts.get(v) ?? 0) + 1);
	const all = [...counts].map(([id, count]) => ({ id, label: labelOf(index, facet.id, id), count }));
	const order = facet.values?.map((v) => v.id);
	if (order) return all.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
	return all.sort((a, b) =>
		facet.id === 'year' ? a.id.localeCompare(b.id) : b.count - a.count || a.label.localeCompare(b.label, 'en-GB')
	);
}

/* ---------- the answer ---------- */

export interface Asked {
	text: string;
	marks: readonly FindMark[];
	sort: Sort;
}
export interface Found {
	record: FindRecord;
	/** Why it was found, where its own lines do not show it. */
	why: string;
}
/** Nothing was found: what is said of that, and where else to look. */
export interface Nothing {
	say: string;
	close?: FindType | undefined;
	other?: FindOther | undefined;
}
export interface Answer {
	mode: 'wall' | 'type' | 'found' | 'none';
	words: readonly Query[];
	/** Up to three, and how many of each are left. */
	types: readonly { type: FindType; count: number }[];
	/** The one type this is the whole answer of. */
	whole?: FindType | undefined;
	rows: readonly Found[];
	/** What a slip was taken for. */
	took?: string | undefined;
	nothing?: Nothing | undefined;
}

const size = (fig: Fig | undefined): number => (fig ? Number(fig.amount) : 0);
const byName = (a: FindRecord, b: FindRecord): number =>
	a.name.localeCompare(b.name, 'en-GB') || (a.id < b.id ? -1 : 1);
/** By size, and by name while amounts are hidden: an order by size would tell which is the largest. */
const bySize =
	(hidden: boolean) =>
	(a: FindRecord, b: FindRecord): number =>
		hidden ? byName(a, b) : size(b.fig) - size(a.fig) || byName(a, b);
/** What ends soonest first; what has no end, last. */
const bySoon =
	(hidden: boolean) =>
	(a: FindRecord, b: FindRecord): number => {
		const [x, y] = [a.end?.on ?? '9', b.end?.on ?? '9'];
		return x === y ? bySize(hidden)(a, b) : x < y ? -1 : 1;
	};

/** The types largest first; while amounts are hidden, in the order of the words (`What`), as the api sends a viewer's. */
export const inOrder = (types: readonly FindType[], hidden: boolean): readonly FindType[] =>
	hidden ? types : types.toSorted((a, b) => size(b.fig) - size(a.fig));

/** Where a word is found on a record, as near its name as it can be. */
function hit({ bag }: Row, q: Query): Bit | undefined {
	let best: Bit | undefined;
	for (const bit of bag) if ((!best || FIELDS.indexOf(bit.f) < FIELDS.indexOf(best.f)) && fits(q, bit.w)) best = bit;
	return best;
}

/** Every word has to be found on it, and not only by words it shares with others. */
function found(row: Row, words: readonly Query[]): Found | undefined {
	const hits = words.map((q) => hit(row, q));
	if (hits.some((h) => !h) || (hits.length > 0 && hits.every((h) => h?.f === 'weak'))) return undefined;
	const why = hits.map((h) => h?.why ?? '').find((w) => w !== '');
	return { record: row.record, why: why ?? '' };
}

/** The types the words are a name of. Two or three letters find one only where they begin its own name, or are a whole
 * word for it. */
function typesFor(index: Index, words: readonly Query[], marks: readonly FindMark[]): Known[] {
	const says = (k: Known, q: Query, list: readonly string[]) =>
		list.some((w) => fits(q, w) && (q.like !== undefined || q.w.length > 3 || w === q.w || k.called.includes(w)));
	const can = index.kinds.filter(
		(k) =>
			words.every((q) => says(k, q, k.bag) || says(k, q, k.weak)) &&
			words.some((q) => says(k, q, k.bag)) &&
			index.rows.some((r) => isA(r.record, k.type) && passes(r.record, marks))
	);
	const sure = can.filter((k) => words.every((q) => k.bag.includes(q.w) || k.weak.includes(q.w)));
	const all = sure.length > 0 ? sure : can;
	// a word for a whole kind is the kind, not each finer type that has the word in its name
	const kinds = all.filter((k) => k.type.of === undefined);
	return [...kinds, ...all.filter((k) => k.type.of !== undefined && !kinds.some((p) => p.type.id === k.type.of))].slice(
		0,
		3
	);
}

/** The type a word that finds nothing may have been meant for. */
function closest(index: Index, words: readonly Query[]): FindType | undefined {
	const meant = (x: string, w: string) =>
		w.startsWith(x) ||
		(x.length > 3 && slipped(x, w)) ||
		(x.length > 4 && w.length > 3 && (x.includes(w) || slipped(x.slice(1), w) || slipped(x.slice(0, -1), w)));
	const lost = words.filter((q) => q.w.length > 2 && !index.vocab.some((v) => v.startsWith(q.w)));
	return index.kinds.find(
		(k) => k.type.of === undefined && lost.some((q) => [...k.bag, ...k.near].some((w) => meant(q.w, w)))
	)?.type;
}

const MONEY = /^[\s£₹$€]*[\d.,]+\s*(?:k|cr|crore|lakh|m)?\s*$/i;

function nothing(index: Index, { text, marks }: Asked, words: readonly Query[], inType: boolean): Nothing {
	const { source } = index;
	const other = words.some((q) => source.other.words.includes(q.w)) ? source.other : undefined;
	const close = other || inType ? undefined : closest(index, words);
	const year = words.length === 1 && /^(?:19|20)\d\d$/.test(words[0]?.w ?? '') ? words[0]?.w : undefined;
	const say = year
		? `Nothing on record ends in ${year}.`
		: MONEY.test(text)
			? 'Amounts are not searched. Try a name, a type, a bank or a year.'
			: (other?.say ??
				(close
					? `The nearest type is ${close.name}.`
					: marks.length > 0
						? 'Take one of the marks above away, or start again.'
						: 'Try a name, a type, a bank or a year.'));
	return { say, close, other };
}

export const typeOf = ({ source }: Index, marks: readonly FindMark[]): FindType | undefined => {
	const [sub, type] = (['sub', 'type'] as const).map((f) => marks.find((m) => m.f === f)?.v);
	return source.subs.find((t) => t.id === sub) ?? source.types.find((t) => t.id === type);
};

/** The records of the types every word is a name of, where no record has the words themselves. */
function rowsByType(index: Index, words: readonly Query[], marks: readonly FindMark[]): Found[] {
	const of = index.kinds.filter((k) => words.every((q) => q.w.length > 2 && k.bag.some((w) => fits(q, w))));
	return index.rows
		.filter(({ record }) => of.some((k) => isA(record, k.type)) && passes(record, marks))
		.map(({ record }) => ({ record, why: '' }));
}

/** What the reader reads first: a name that begins as it was typed. */
function starts(row: FindRecord, text: string, first: Query | undefined): boolean {
	if (text === '') return false;
	return (
		row.name.toLowerCase().startsWith(text) || (first?.like !== undefined && fits(first, wordsIn(row.name)[0] ?? ''))
	);
}

export function answer(index: Index, asked: Asked, hidden: boolean): Answer {
	const { text, marks, sort } = asked;
	const { source } = index;
	const words = askedWords(text, source.year).map((w) => queryOf(w, index.vocab));
	const bare = words.length === 0;
	const took = words.some((q) => q.like) ? words.map(takenFor).join(' ') : undefined;
	if (bare && marks.length === 0) return { mode: 'wall', words, types: [], rows: [] };

	const inType = typeOf(index, marks);
	let rows = index.rows.filter((r) => passes(r.record, marks)).flatMap((r) => found(r, words) ?? []);
	if (!inType && !bare && rows.length === 0) rows = rowsByType(index, words, marks);

	const year = marks.some((m) => m.f === 'year');
	const soon = sort === 'soon' || (bare && !inType && year);
	const typed = text.trim().toLowerCase();
	const first = (f: Found) => (sort === 'big' && !soon && starts(f.record, typed, words[0]) ? 0 : 1);
	const by = sort === 'name' ? byName : soon ? bySoon(hidden) : bySize(hidden);
	rows.sort((a, b) => first(a) - first(b) || by(a.record, b.record));
	// put in order of when they end, or kept to a year, each says when
	if (soon || year) rows = rows.map((f) => ({ ...f, why: f.record.end?.say ?? f.why }));

	const left = (t: FindType) => rows.filter((f) => isA(f.record, t)).length;
	const all = (t: FindType) => index.rows.filter((r) => isA(r.record, t) && passes(r.record, marks)).length;
	const named = inType || bare || rows.length === 1 ? [] : typesFor(index, words, marks).map((k) => k.type);
	// under its own type a record need not say that it is one
	if (named.length > 0 || inType?.of !== undefined) {
		const each = (r: FindRecord) => source.subs.find((t) => t.id === r.sub)?.each;
		rows = rows.map((f) => (f.why === each(f.record) ? { ...f, why: '' } : f));
	}
	const types = named.map((type) => ({ type, count: all(type) }));
	const one = named.length === 1 ? named[0] : undefined;
	const whole =
		inType && bare
			? rows.length > 1
				? inType
				: undefined
			: one && rows.length > 0 && left(one) === rows.length && rows.length === all(one)
				? one
				: undefined;
	const mode = whole ? 'type' : rows.length > 0 || types.length > 0 ? 'found' : 'none';
	return {
		mode,
		words,
		types,
		whole,
		rows,
		took,
		...(mode === 'none' ? { nothing: nothing(index, asked, words, inType !== undefined) } : {})
	};
}

/* ---------- how it can be narrowed and put in order ---------- */

/** At most this many of each way are offered at once. */
const most = (f: FacetId): number => (f === 'type' || f === 'sub' ? 7 : f === 'year' ? 5 : 4);

/** The ways to cut what was found further: only those that would. */
export function narrowing(
	index: Index,
	{ mode, rows }: Answer,
	marks: readonly FindMark[]
): { id: FacetId; values: Value[] }[] {
	if (mode === 'wall' || mode === 'none') return [];
	const records = rows.map((f) => f.record);
	const one = records.every((r) => r.type === records[0]?.type);
	return index.source.facets
		.filter(
			(f) =>
				!marks.some((m) => m.f === f.id) &&
				(f.id !== 'sub' || one) &&
				(f.narrow === true || (mode === 'type' && f.id !== 'type'))
		)
		.map((f) => ({ id: f.id, all: tally(index, f, records) }))
		.map(({ id, all }) => ({
			id,
			values: all.length < 2 ? [] : all.filter((v) => v.count < records.length).slice(0, most(id))
		}))
		.filter((f) => f.values.length > 0);
}

/** The orders worth offering: by size only while sizes may be told, by date only where there are dates. */
export function sorts({ mode, rows }: Answer, hidden: boolean): Sort[] {
	if (mode !== 'type' || rows.length < 3) return [];
	const dated = rows.filter((f) => f.record.end).length > 1;
	const all: Sort[] = [...(hidden ? [] : ['big' as const]), ...(dated ? ['soon' as const] : []), 'name'];
	return all.length > 1 ? all : [];
}
