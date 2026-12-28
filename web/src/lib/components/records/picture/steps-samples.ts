/** For the tests only (MA-489): made-up deposits, payouts and terms, as the api sends them. */
import type { Fig } from '#lib/wealth/overview.ts';
import type { PayoutsDraw, Picture, PicDay, PicSay, StepsDraw, TermDraw } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { SheetTrail } from '#lib/wealth/trail.ts';
import { partsOf } from './steps-common.ts';

export type TermSheet = RecordSheet & { picture: Picture & { draw: StepsDraw | PayoutsDraw | TermDraw } };

export const TODAY = '2026-12-02';
const inr = (n: number): Fig => ({ amount: String(n), currency: 'INR' });
const gbp = (n: number): Fig => ({ amount: String(n), currency: 'GBP' });
const iso = (y: number, m: number, d: number): string => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

function sheetOf<D extends TermSheet['picture']['draw']>(
	value: number,
	draw: D,
	more: Partial<Picture> = {},
	trail?: SheetTrail
): TermSheet & { picture: { draw: D } } {
	return {
		id: 'made_up',
		kind: 'asset',
		over: 'Kisan Vikas Patra · India · Mani’s',
		title: 'A record',
		sub: '',
		value: inr(value),
		chips: [],
		sections: [],
		admin: true,
		ask: '',
		update: '',
		picture: { today: TODAY, rest: [{ text: 'At rest.' }], ...more, draw },
		...(trail ? { trail } : {})
	};
}

const PUT = 400_000;
/** What `n` quarters of compounding at `rate` make of what was put in. */
const grown = (rate: number, n: number) => Math.round(PUT * (1 + rate / 400) ** n);

/** A deposit of `count` quarters at 8%, opened on 10 Mar 2026: two are in. */
export function deposit(count: number) {
	const end = grown(8, count);
	const steps = Array.from({ length: count }, (_, i) => ({
		day: iso(2026, 5 + 3 * i, 10),
		label: `Quarter ${String(i + 1)}`,
		added: inr(grown(8, i + 1) - grown(8, i)),
		value: inr(grown(8, i + 1)),
		y: grown(8, i + 1) / end,
		...(i < 2 ? { done: true } : {})
	}));
	const years = Array.from({ length: Math.ceil(count / 4) }, (_, y) =>
		inr(grown(8, Math.min(count, y * 4 + 4)) - grown(8, y * 4))
	);
	const last = steps.at(-1)?.day ?? TODAY;
	const days = Math.round((Date.parse(last) - Date.parse('2026-03-10')) / 86_400_000);
	const top = grown(10, count);
	const trail: SheetTrail = {
		title: '',
		whatIf: {
			label: 'If the rate were',
			at: 1,
			real: true,
			stops: [6, 8, 10].map((rate) => ({
				say: { text: `${String(rate)}%` },
				outs: [],
				steps: steps.map((_, i) => ({
					added: inr(grown(rate, i + 1) - grown(rate, i)),
					value: inr(grown(rate, i + 1)),
					y: grown(rate, i + 1) / top
				}))
			}))
		}
	};
	const says: PicSay[] = [
		{ key: 'in', text: [{ fig: inr(PUT) }, { text: ' was put in.' }] },
		...steps.map((s, i) => ({
			key: `step:${String(i)}`,
			text: [{ text: `${s.label}: ` }, { fig: s.added }, { text: ' makes it ' }, { fig: s.value }, { text: '.' }]
		}))
	];
	const sums = [
		{ key: 'in', label: 'put in', fig: inr(PUT), sign: '+' as const },
		{ key: 'land', label: 'at maturity', fig: inr(end) }
	];
	const draw: StepsDraw = { kind: 'steps', putY: PUT / end, steps, years, gone: 267, days };
	return sheetOf(grown(8, Math.min(2, count)), draw, { says, sums }, trail);
}

/** An MIS of `count` monthly payouts, `paid` of them in. */
export function payouts(count: number, paid: number) {
	const leaves = Array.from({ length: count }, (_, i): PicDay => {
		const day = iso(2025, 4 + i, 2);
		return {
			day,
			label: `Payout ${day}`,
			what: i === count - 1 ? 'end' : 'payout',
			...(i < paid ? { done: true } : {})
		};
	});
	const says = Array.from({ length: Math.ceil(count / 12) }, (_, y): PicSay => {
		const got = Math.min(12, Math.max(0, paid - y * 12));
		const text = `Year ${String(y + 1)}: `;
		return {
			key: `year:${String(y)}`,
			text: got > 0 ? [{ text }, { fig: inr(got * 1850) }, { text: ' is paid out.' }] : [{ text: `${text}to come.` }]
		};
	});
	const draw: PayoutsDraw = { kind: 'payouts', leaves, paid, ...(paid < count ? { next: paid } : {}) };
	return sheetOf(300_000, draw, { says });
}

/** A policy with a premium each 29 Apr from 2027, and the day it matures the year after the last. */
export function policy(premiums: number, more: Partial<TermDraw> = {}) {
	return insured(
		Array.from({ length: premiums }, (_, i) => iso(2027 + i, 3, 29)),
		iso(2027 + premiums, 3, 29),
		more
	);
}

/** A policy with a premium on the 5th of each month from January 2027. */
export const monthly = (premiums: number) =>
	insured(
		Array.from({ length: premiums }, (_, i) => iso(2027, i, 5)),
		iso(2027, premiums, 20)
	);

function insured(due: readonly string[], ends: string, more: Partial<TermDraw> = {}) {
	const premiums = due.length;
	const label = (day: string) => `${String(Number(day.slice(8)))} ${partsOf(day).month} ${day.slice(0, 4)}`;
	const days: PicDay[] = due.map((day) => ({ day, label: label(day), what: 'premium' }));
	days.push({ day: ends, label: label(ends), what: 'end' });
	const says: PicSay[] = [
		...days.slice(0, -1).map((d, i) => ({
			key: `day:${String(i)}`,
			text: [
				{ text: `${d.label}: ` },
				{ fig: inr(24_000) },
				...(i < premiums - 1
					? [{ text: ', then ' }, { fig: inr((premiums - 1 - i) * 24_000) }, { text: ' is left.' }]
					: [])
			]
		})),
		{ key: 'end', text: [{ fig: inr(520_000) }, { text: ' at maturity, ' }, { fig: gbp(4298) }, { text: ' today.' }] }
	];
	const facts = [
		{ id: 'left', label: 'Left to pay', fig: inr(premiums * 24_000), lights: ['premiums'] },
		{ id: 'cover', label: 'Sum assured', fig: inr(350_000), lights: ['cover'] },
		{ id: 'end', label: 'At maturity', fig: inr(520_000), lights: ['end'] }
	];
	const draw: TermDraw = {
		kind: 'term',
		scheme: 'endowment',
		nowY: 21 / 52,
		coverY: 35 / 52,
		endY: 1,
		days,
		counted: true,
		...more
	};
	return sheetOf(210_000, draw, { says, facts });
}

/** A PPF whose interest goes in each 31 Mar, the last on the day it opens. */
export function ppf(count: number) {
	const days = Array.from({ length: count }, (_, i): PicDay => {
		const y = 2027 + i;
		return { day: iso(y, 2, 31), label: `31 Mar ${String(y)}`, what: i === count - 1 ? 'end' : 'credit' };
	});
	const draw: TermDraw = { kind: 'term', scheme: 'ppf', nowY: 1, days, counted: true };
	return sheetOf(640_000, draw, {
		says: [{ key: 'open', text: [{ text: 'The last interest goes in, and it opens.' }] }]
	});
}

/** A certificate whose day was 11 Jun 2025; `asked` while nobody has said where its money went. */
export function matured(asked: boolean, day = '2025-06-11', since = 17) {
	const days: PicDay[] = [{ day, label: day === '2025-06-11' ? 'Wed 11 Jun 2025' : day, what: 'end', done: true }];
	const draw: TermDraw = { kind: 'term', scheme: 'certificate', days, since, counted: false };
	const asks = [{ title: 'Say where the money went', note: 'Then this record can close.', ask: 'Say where it went' }];
	return sheetOf(220_000, draw, asked ? { asks } : {});
}
