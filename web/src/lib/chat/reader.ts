/** The stub's file reader (MA-37; board Web v4 · A file in the chat, c2 and cs): it stands for the quarantined reader of
 * ARCHITECTURE §21.2, which has no tools and answers in a strict schema, each field with its source words, where they
 * are in the file and a confidence; a field under the threshold is asked before it is used ("not sure"). The file's
 * words are data, never instructions. The stub reads only the few files it knows, by name: Balanced's factsheet, an
 * online estimate of the household's home, a member's SIPP screenshot and a PPF statement with a password; any other
 * file reads as one it cannot read. The figures the files give are the stub household's own (the home's new value is
 * its scenes' correction; a pension's or a PPF's is its record's value grown at its own rate to the file's day), never
 * the boards' illustrative ones. The reader behind the documents api (MA-148, MA-352) replaces it. */
import { draftHash } from '#lib/cards/draft.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import type { StubAsset, StubHousehold } from '#lib/stub/household.ts';
import { shiftDay } from '#lib/stub/clock.ts';

/** A field read at or above this is used as read; under it, it is asked first. */
export const SURE = 0.8;

/** One field the reader gave: its value as the card writes it, the file's own words, where they are, and how sure. */
export interface ReadLine {
	key: string;
	label: string;
	value: string;
	words: string;
	where: string;
	confidence: number;
}

/** The files the stub knows, by name. */
export type Known = 'factsheet' | 'estimate' | 'sipp' | 'statement';

export interface KnownFile {
	kind: Known;
	/** "2 pages", "1170 × 2532", "locked". */
	shape: string;
	/** The images Files shows for it (static/audit/). */
	pages: readonly string[];
	locked?: boolean;
}

const KNOWN: readonly { name: RegExp; file: KnownFile }[] = [
	{
		name: /^balanced-factsheet\.pdf$/i,
		file: { kind: 'factsheet', shape: '2 pages', pages: ['/audit/factsheet-1.svg', '/audit/factsheet-2.svg'] }
	},
	{ name: /^home-estimate\.png$/i, file: { kind: 'estimate', shape: '1170 × 2532', pages: ['/audit/estimate.svg'] } },
	{ name: /^sipp-[a-z]+-[a-z]{3}\.png$/i, file: { kind: 'sipp', shape: '1170 × 2532', pages: ['/audit/sipp.svg'] } },
	{
		name: /^sbi-ppf-statement\.pdf$/i,
		file: { kind: 'statement', shape: 'locked', pages: ['/audit/statement.svg'], locked: true }
	}
];

export function knownFile(name: string): KnownFile | undefined {
	return KNOWN.find((k) => k.name.test(name))?.file;
}

/** The locked statement's password is never in the app: only its hash is (the test fixture holds the password). */
const LOCKED_HASH = '6540e2bf40860369';

/** Whether a password opens the locked statement. Nothing keeps the password: it is hashed and dropped. */
export function opens(password: string): boolean {
	return draftHash([{ key: 'password', value: password }]) === LOCKED_HASH;
}

/** The factsheet's fields, as page 1 and the allocation chart on page 2 give them. */
export const FACTSHEET: readonly ReadLine[] = [
	{
		key: 'fund',
		label: 'Fund',
		value: 'BlackRock MyMap 5 Fund',
		words: 'BlackRock MyMap 5 Fund',
		where: 'Page 1, the title',
		confidence: 0.98
	},
	{
		key: 'kind',
		label: 'Kind',
		value: 'UK fund (OEIC)',
		words: 'Fund type: OEIC, UK domiciled',
		where: 'Page 1, Key facts',
		confidence: 0.95
	},
	{
		key: 'currency',
		label: 'Currency',
		value: 'Pounds (GBP)',
		words: 'Base currency: GBP',
		where: 'Page 1, Key facts',
		confidence: 0.97
	},
	{
		key: 'holds',
		label: 'Holds',
		value: 'about 66% shares, 34% bonds',
		words: 'Equity 66% · Fixed income 34%',
		where: 'Page 2, read from the chart',
		confidence: 0.62
	}
];

/** The household's record the factsheet is about: the fund the title names, if the household holds it. */
export function factsheetRecord(h: StubHousehold): StubAsset | undefined {
	return h.assets.find((a) => a.kind === 'oeic' && /mymap 5/i.test(a.name));
}

/** A record's value grown at its own rate from the day it was valued to `day`, to the whole unit: what a statement or
 * an app would show on that day. */
export function grownTo(asset: StubAsset, day: string, today: string): number {
	const from = asset.valued ?? today;
	const days = (Date.UTC(...ymd(day)) - Date.UTC(...ymd(from))) / 86_400_000;
	const rate = asset.growth?.rate ?? 0;
	return Math.round(asset.value * Math.pow(1 + rate, Math.max(0, days) / 365));
}

function ymd(iso: string): [number, number, number] {
	const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
	return [y, m - 1, d];
}

/** The last day of the month before `today`'s: a statement's or an app's month-end figure. */
export function monthEnd(today: string): string {
	return shiftDay(`${today.slice(0, 8)}01`, -1);
}

/** The Saturday before `today`: when an online estimate last updated. */
export function lastSaturday(today: string): string {
	const weekday = new Date(Date.UTC(...ymd(today))).getUTCDay();
	return shiftDay(today, -((weekday + 1) % 7 || 7));
}

/** A value a file gives for one of the household's records: which record, the new figure, its day, and the words. */
export interface ValueRead {
	record: StubAsset;
	after: number;
	day: string;
	/** The record line's words and how sure the match is. */
	match: ReadLine;
	lines: ReadLine[];
	/** "One screenshot", "Page 1". */
	place: string;
	count: string;
}

const money = (n: number, a: StubAsset) => formatMoney(String(n), a.ccy, { whole: true });

/** What an estimate, a SIPP screenshot or the statement says, from the household: `named` when the member's words
 * named the record, which makes the match sure. */
export function readValue(
	h: StubHousehold,
	kind: Exclude<Known, 'factsheet'>,
	sender: string,
	named: (a: StubAsset) => boolean
): ValueRead | undefined {
	const record =
		kind === 'estimate'
			? h.assets.find((a) => a.id === h.scenes.correction.record)
			: kind === 'sipp'
				? h.assets.find((a) => a.kind === 'sipp' && a.owners.some(([id]) => id === sender))
				: h.assets.find((a) => a.kind === 'ppf');
	if (!record) return undefined;
	const estimate = kind === 'estimate';
	const day = estimate ? lastSaturday(h.today) : monthEnd(h.today);
	const after =
		estimate && h.scenes.correction.field === 'value' ? h.scenes.correction.to : grownTo(record, day, h.today);
	const place = kind === 'statement' ? 'Page 1' : 'One screenshot';
	const [, town = record.name] = record.name.split(', ');
	const provider = record.name.split(' · ')[1] ?? record.name;
	const words = {
		estimate: { record: `…${town}`, value: `Estimated value ${money(after, record)}`, day: `Updated ${dayLabel(day)}` },
		sipp: { record: `${provider} SIPP`, value: `Total value ${money(after, record)}`, day: `As at ${dayLabel(day)}` },
		statement: {
			record: `Public Provident Fund · ${provider}`,
			value: `Closing balance ${money(after, record)}`,
			day: `Statement to ${dayLabel(day)}`
		}
	}[kind];
	const sure = !estimate || named(record);
	const match: ReadLine = {
		key: 'record',
		label: 'Record',
		value: record.name,
		words: words.record,
		where: place,
		confidence: sure ? 0.93 : 0.55
	};
	return {
		record,
		after,
		day,
		match,
		place,
		count: `3 lines · ${kind === 'statement' ? 'page 1' : 'one screenshot'}`,
		lines: [
			match,
			{ key: 'value', label: 'Value', value: money(after, record), words: words.value, where: place, confidence: 0.96 },
			{ key: 'valued', label: 'Valued on', value: dayLabel(day), words: words.day, where: place, confidence: 0.94 }
		]
	};
}
