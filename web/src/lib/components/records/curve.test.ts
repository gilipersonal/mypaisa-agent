import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Currency } from '#lib/formatting/money.ts';
import type { CurvePoint, CurveRange, CurveRangeId, CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { TestIDs } from '#lib/test-ids.ts';
import CurveCases from './CurveCases.svelte';
import {
	bitsSaid,
	dateLabels,
	dayText,
	gutterOf,
	nearestPoint,
	offText,
	pointSaid,
	rangeOf,
	readsAcross,
	shapeOf,
	smallDots,
	stepPoint
} from './curve.ts';

/* The picked board's made-up accounts (Web v4 · Investment account), sent as the api composes them. The titles' AC
 * numbers are the tests' in docs/backend/investments-design.md, section 4. */

const TODAY = '2026-12-21';
type Flow = readonly [string, number];

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function label(day: string): string {
	const d = new Date(`${day}T00:00:00Z`);
	return `${WD[d.getUTCDay()] ?? ''} ${String(d.getUTCDate())} ${MON[d.getUTCMonth()] ?? ''} ${String(d.getUTCFullYear())}`;
}

interface Account {
	ccy: Currency;
	bal: readonly Flow[];
	flow: readonly Flow[];
	ranges: CurveRange[];
}

function section(a: Account): CurveSection {
	const inBy = (day: string) => a.flow.reduce((t, f) => (f[1] > 0 && f[0] <= day ? t + f[1] : t), 0);
	const netBy = (day: string) => a.flow.reduce((t, f) => (f[0] <= day ? t + f[1] : t), 0);
	const top = Math.max(...a.bal.map((b) => b[1]), ...a.flow.map((f) => netBy(f[0])));
	const fig = (n: number, pre?: string): Fig => ({ amount: String(n), currency: a.ccy, ...(pre ? { pre } : {}) });
	const out = a.flow.some((f) => f[1] < 0);
	const lost = a.bal.some((b) => b[1] < netBy(b[0]));
	return {
		kind: 'curve',
		title: 'Balance against money in',
		points: a.bal.map(([day, value]): CurvePoint => {
			const net = netBy(day);
			const gain = value - net;
			const pct = `${gain < 0 ? '−' : ''}${((Math.abs(gain) / inBy(day)) * 100).toFixed(1)}%`;
			return {
				day,
				label: label(day),
				balance: fig(value),
				moneyIn: fig(net),
				gain: {
					word: gain < 0 ? 'Loss' : 'Gain',
					fig: fig(Math.abs(gain), gain < 0 ? '▼ ' : '▲ '),
					pct,
					up: gain >= 0
				},
				y: value / top,
				inY: net / top
			};
		}),
		steps: a.flow.map(([day]) => ({ day, y: netBy(day) / top })),
		marks: a.flow.map(([day, n]) => ({ day, way: n < 0 ? 'out' : 'in' })),
		ranges: a.ranges,
		start: 'all',
		putLabel: out ? 'Money in, net' : 'Money in',
		legend: [
			{ key: 'balance', text: 'Balance' },
			{ key: 'in', text: out ? 'Money in, net of what came out' : 'Money in' },
			{ key: 'gain', text: '▲ Gain' },
			...(lost ? [{ key: 'loss' as const, text: '▼ Loss' }] : []),
			{ key: 'paid', text: 'Paid in' },
			...(out ? [{ key: 'taken' as const, text: 'Taken out' }] : [])
		],
		foot: `Drawn from the ${String(a.bal.length)} balances on record, a dot at each. Between them the line is only a join: MyPaisa never fills in a balance it was not given.`,
		aria: 'The balance against the money put in'
	};
}

const range = (id: CurveRangeId, name: string, from: string, more: Partial<CurveRange> = {}): CurveRange => ({
	id,
	label: name,
	from,
	to: TODAY,
	low: 0,
	high: 1.08,
	xs: [
		{ label: 'Start', at: 0 },
		{ label: 'Today', at: 1 }
	],
	ys: [],
	...more
});
const amounts = (...ys: [string, number][]) => ys.map(([l, at]) => ({ label: l, at, amount: true }));
const NONE = 'one balance in the last month';

/** £500 a month on the days the board pays it, from Aug 2023. */
const MONTHLY =
	'2023-08-01 2023-09-01 2023-10-02 2023-11-01 2023-12-01 2024-01-02 2024-02-01 2024-03-01 2024-04-01 2024-05-01 2024-06-03 2024-07-01 2024-08-01 2024-09-02 2024-10-01 2024-11-01 2024-12-02 2025-01-02 2025-02-03 2025-03-03 2025-04-01 2025-05-01 2025-06-02 2025-07-01 2025-08-01 2025-09-01 2025-10-01 2025-11-03 2025-12-01 2026-01-02 2026-02-02 2026-03-02 2026-04-01 2026-05-01 2026-06-01 2026-07-01 2026-08-03 2026-09-01 2026-10-01 2026-11-02 2026-12-01'.split(
		' '
	);

/** f-1a-desktop, f-1a-phone and f-hide: a gain, monthly payments and one taken out. */
const isa = section({
	ccy: 'GBP',
	bal: [
		['2023-10-05', 4960],
		['2024-01-05', 6820],
		['2024-04-05', 8690],
		['2024-07-05', 10420],
		['2024-10-05', 11940],
		['2025-01-05', 13900],
		['2025-04-05', 13760],
		['2025-07-05', 14980],
		['2025-10-05', 17360],
		['2026-01-05', 19240],
		['2026-04-05', 20310],
		['2026-07-05', 23050],
		['2026-10-05', 25480],
		['2026-11-05', 26010],
		['2026-12-05', 26480],
		['2026-12-21', 27060]
	],
	flow: [['2023-07-03', 3500] as const, ...MONTHLY.map((d) => [d, 500] as const), ['2025-06-17', -1500] as const].sort(
		(a, b) => a[0].localeCompare(b[0])
	),
	ranges: [
		range('1m', '1M', '2026-11-21', { low: 0.8, high: 1.02 }),
		range('6m', '6M', '2026-06-21', { low: 0.7, high: 1.03 }),
		range('1y', '1Y', '2025-12-21', {
			low: 0.6,
			high: 1.03,
			ys: amounts(['£20k', 0.3], ['£25k', 0.75]),
			xs: [
				{ label: 'Dec 2025', at: 0 },
				{ label: 'Apr', at: 0.2767 },
				{ label: 'Jul', at: 0.526 },
				{ label: 'Oct', at: 0.7781 },
				{ label: 'Today', at: 1 }
			],
			said: [
				{ text: 'From ' },
				{ fig: { amount: '19240', currency: 'GBP' } },
				{ text: ' on Mon 5 Jan 2026: ' },
				{ fig: { amount: '5500', currency: 'GBP' } },
				{ text: ' paid in, and the investments gained ' },
				{ fig: { amount: '2320', currency: 'GBP', pre: '▲ ' } },
				{ text: '.' }
			]
		}),
		range('tax', 'Tax year', '2026-04-05', { low: 0.65, high: 1.03 }),
		range('all', 'All', '2023-07-03', {
			ys: amounts(['£0', 0], ['£10k', 0.342], ['£20k', 0.684]),
			xs: [
				{ label: 'Jul 2023', at: 0 },
				{ label: '2024', at: 0.1436 },
				{ label: '2025', at: 0.4325 },
				{ label: '2026', at: 0.7206 },
				{ label: 'Today', at: 1 }
			]
		})
	]
});

/** f-loss: ▼ £880, −11.0%, and 1M off. */
const gia = section({
	ccy: 'GBP',
	bal: [
		['2024-04-05', 2050],
		['2024-07-05', 3480],
		['2024-10-05', 3390],
		['2025-01-05', 5420],
		['2025-04-05', 4830],
		['2025-07-05', 6310],
		['2025-10-05', 6440],
		['2026-01-05', 6180],
		['2026-04-05', 6950],
		['2026-07-05', 7240],
		['2026-10-05', 6980],
		['2026-12-21', 7120]
	],
	flow: [
		['2024-02-06', 2000],
		['2024-06-12', 1500],
		['2024-11-14', 2000],
		['2025-06-03', 1500],
		['2026-02-10', 1000]
	],
	ranges: [range('1m', '1M', '2026-11-21', { off: NONE }), range('all', 'All', '2024-02-06')]
});

/** f-rupee: rupees in lakh and crore, no loss. */
const demat = section({
	ccy: 'INR',
	bal: [
		['2023-09-30', 206800],
		['2025-03-31', 584100],
		['2026-09-30', 1041700],
		['2026-12-21', 1100000]
	],
	flow: [
		['2023-08-10', 198000],
		['2024-08-08', 286000],
		['2026-08-10', 396000]
	],
	ranges: [
		range('1m', '1M', '2026-11-21', { off: NONE }),
		range('all', 'All', '2023-08-10', { ys: amounts(['₹0', 0], ['₹5L', 0.42], ['₹10L', 0.84]) })
	]
});

const pick = (s: CurveSection, id: CurveRangeId): CurveRange => {
	const r = s.ranges.find((x) => x.id === id);
	if (!r) throw new Error(id);
	return r;
};
const point = (s: CurveSection, i: number): CurvePoint => {
	const p = s.points.at(i);
	if (!p) throw new Error(String(i));
	return p;
};

function strip(s: string): string {
	let out = '';
	let at = 0;
	for (;;) {
		const open = s.indexOf('<!--', at);
		if (open < 0) return out + s.slice(at);
		const close = s.indexOf('-->', open + 4);
		if (close < 0) return out + s.slice(at, open);
		out += s.slice(at, open);
		at = close + 3;
	}
}
const html = (props: ComponentProps<typeof CurveCases>) => strip(render(CurveCases, { props }).body);
/** The words outside every tag, one space between. */
function words(s: string): string {
	let out = '';
	let inTag = false;
	for (const c of s) {
		if (c === '<') {
			inTag = true;
			out += ' ';
		} else if (c === '>') inTag = false;
		else if (!inTag) out += c;
	}
	return out.replace(/\s+/g, ' ').trim();
}
const count = (s: string, part: string) => s.split(part).length - 1;
const attr = (s: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(s)?.[1];
/** The reading's own markup: from its test id to the plot. */
const reading = (s: string) =>
	words(`<i ${s.slice(s.indexOf(`data-testid="${TestIDs.curveReading}"`), s.indexOf('class="bc-plot'))}`);
const ys = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe('the line, the steps and the gap between them', () => {
	it('MA-459 AC4: the line joins the recorded balances and nothing else, a dot at each', () => {
		const shape = shapeOf(isa, pick(isa, 'all'));
		expect(shape.points.map((p) => p.point.day)).toEqual(isa.points.map((p) => p.day));
		expect(ys(shape.line)).toHaveLength(16);
		// The board's own places: 7.42% and 83.03% down for the first, the right edge for today's.
		expect(ys(shape.line)[0]).toEqual([7.42, 83.03]);
		expect(ys(shape.line).at(-1)).toEqual([100, 7.41]);
		expect(count(html({ section: isa }), 'class="bc-dot')).toBe(16);
	});

	it('MA-459 AC4: the money in steps: each amount holds until the next payment, then to today', () => {
		const at = ys(shapeOf(gia, pick(gia, 'all')).steps);
		for (let i = 1; i < at.length; i++) {
			const [a, b] = [at[i - 1] ?? [], at[i] ?? []];
			expect(a[0] === b[0] || a[1] === b[1]).toBe(true);
		}
		expect(at[0]?.[0]).toBe(0);
		expect(at.at(-1)?.[0]).toBe(100);
	});

	it('MA-459 AC4: a range slices by day, and the join from the balance before it comes in at its left edge', () => {
		const shape = shapeOf(isa, pick(isa, '1y'));
		expect(shape.points.map((p) => p.point.day)[0]).toBe('2026-01-05');
		expect(shape.points).toHaveLength(7);
		const line = ys(shape.line);
		expect(line).toHaveLength(8);
		expect(line[0]?.[0]).toBe(0);
		// The steps start at the amount in force at the edge.
		expect(ys(shape.steps)[0]?.[0]).toBe(0);
		expect(shape.marks.every((m) => m.x >= 0 && m.x <= 1)).toBe(true);
		expect(shape.marks).toHaveLength(12);
	});

	it('MA-459 AC4: a range that begins on a recorded balance draws no join before it', () => {
		const line = ys(shapeOf(isa, pick(isa, 'tax')).line);
		expect(line).toHaveLength(6);
		expect(line[0]?.[0]).toBe(0);
	});

	const small = (days: [string, number, 'Gain' | 'Loss'][], steps: [string, number][]): CurveSection => ({
		...isa,
		points: days.map(([day, y, word]) => ({
			day,
			label: day,
			balance: { amount: '1', currency: 'GBP' },
			gain: { word, fig: { amount: '1', currency: 'GBP' }, up: word === 'Gain' },
			y
		})),
		steps: steps.map(([day, y]) => ({ day, y })),
		marks: []
	});
	const flat = range('all', 'All', '2026-01-01', { to: '2026-01-11', low: 0, high: 1 });

	it('MA-459 AC16: a dip under the step between two balances at a gain is not shaded a loss', () => {
		// A payment on the 5th lifts the step over the join until the 11th's balance catches up.
		const s = small(
			[
				['2026-01-01', 0.5, 'Gain'],
				['2026-01-11', 0.9, 'Gain']
			],
			[
				['2026-01-01', 0.4],
				['2026-01-05', 0.8]
			]
		);
		const shape = shapeOf(s, flat);
		expect(shape.loss).toBe('');
		expect(count(shape.gain, 'Z')).toBe(2);
	});

	it('MA-459 AC7: a stretch that touches a balance below its money in is shaded a loss under the step, a gain over it', () => {
		const s = small(
			[
				['2026-01-01', 0.8, 'Gain'],
				['2026-01-11', 0.2, 'Loss']
			],
			[['2026-01-01', 0.5]]
		);
		const shape = shapeOf(s, flat);
		// They cross half way, where the join meets the step.
		expect(ys(shape.gain)).toEqual([
			[0, 20],
			[50, 50],
			[50, 50],
			[0, 50]
		]);
		expect(ys(shape.loss)).toEqual([
			[50, 50],
			[100, 80],
			[100, 50],
			[50, 50]
		]);
	});

	it('MA-459 AC16: no shade where there is no gap, or before the first money in on record', () => {
		const level = small(
			[
				['2026-01-01', 0.5, 'Gain'],
				['2026-01-11', 0.5, 'Gain']
			],
			[['2026-01-01', 0.5]]
		);
		expect(shapeOf(level, flat)).toMatchObject({ gain: '', loss: '' });
		const none = shapeOf({ ...level, steps: [] }, flat);
		expect(none).toMatchObject({ gain: '', loss: '', steps: '' });
		const later = shapeOf({ ...level, steps: [{ day: '2026-01-06', y: 0.25 }] }, flat);
		expect(Math.min(...ys(later.gain).map((p) => p[0] ?? 0))).toBe(50);
	});

	it('MA-459 AC16: a window of no length or no height places everything at its foot, never off the page', () => {
		const one = range('all', 'All', '2026-01-01', { to: '2026-01-01', low: 0.5, high: 0.5 });
		const s = small([['2026-01-01', 0.5, 'Gain']], [['2026-01-01', 0.5]]);
		expect(shapeOf(s, one).points).toMatchObject([{ x: 0, y: 0 }]);
	});

	it('MA-459 AC16: a loss draws its own shade, and rupees with no loss draw none', () => {
		expect(shapeOf(gia, pick(gia, 'all')).loss).not.toBe('');
		expect(shapeOf(demat, pick(demat, 'all')).loss).toBe('');
		expect(words(html({ section: gia }))).toContain('▼ Loss');
		expect(words(html({ section: demat }))).not.toContain('▼ Loss');
	});
});

describe('the payments on the time axis', () => {
	it('MA-459 AC16: a mark for each payment, the one taken out hollow', () => {
		const all = html({ section: isa });
		const pays = all.slice(all.indexOf('class="bc-pays'), all.indexOf('mp-chartaxis'));
		expect(count(pays, '<i')).toBe(43);
		expect(pays.match(/<i class="[^"]*\bout\b/g)).toHaveLength(1);
	});

	it('MA-459 AC16: the household’s curve, with no payment marks, draws no row for them', () => {
		expect(html({ section: { ...isa, marks: [] } })).not.toContain('bc-pays');
	});
});

describe('the reading', () => {
	it('MA-459 AC16: at rest it is today’s balance, its money in and its gain with ▲', () => {
		expect(reading(html({ section: isa }))).toBe(
			'Today, Mon 21 Dec 2026 Balance £27,060 Money in, net £22,500 Gain ▲ £4,560 19.0%'
		);
	});

	it('MA-459 AC7: an account below what went in reads Loss with ▼, in quiet ink', () => {
		const h = html({ section: gia });
		expect(reading(h)).toBe('Today, Mon 21 Dec 2026 Balance £7,120 Money in £8,000 Loss ▼ £880 −11.0%');
		expect(h).toContain('mp-dq');
		expect(attr(h, 'aria-valuetext')).toBe('Mon 21 Dec 2026, balance £7,120, money in £8,000, down 11.0%');
	});

	it('MA-459 AC16: rupees read in lakh and crore, the scale too', () => {
		const h = html({ section: demat });
		expect(reading(h)).toContain('Balance ₹11,00,000 Money in ₹8,80,000 Gain ▲ ₹2,20,000 25.0%');
		expect(words(h)).toContain('₹0 ₹5L ₹10L');
	});

	it('MA-459 AC16: held at another balance it says that day, moves the cursor and is spoken', () => {
		const h = html({ section: isa, reading: 6 });
		expect(reading(h)).toBe('Sat 5 Apr 2025 Balance £13,760 Money in, net £14,000 Loss ▼ £240 −1.7%');
		expect(attr(h, 'aria-valuenow')).toBe('7');
		expect(attr(h, 'aria-valuemax')).toBe('16');
		const said = 'Sat 5 Apr 2025, balance £13,760, money in £14,000, down 1.7%';
		expect(attr(h, 'aria-valuetext')).toBe(said);
		expect(h).toContain(`aria-live="polite">${said}</p>`);
		expect(h).toMatch(/class="bc-cur[^>]*left: ?50\.67%/);
	});

	it('MA-459 AC16: the live region is quiet until a balance is read', () => {
		expect(html({ section: isa })).toContain('aria-live="polite"></p>');
	});

	it('MA-459 AC16: a pointer lands only on a recorded balance, the nearest', () => {
		const pts = shapeOf(isa, pick(isa, 'all')).points;
		for (let f = -0.1; f <= 1.1; f += 0.01) {
			const i = nearestPoint(pts, f);
			const away = Math.abs((pts[i]?.x ?? 9) - f);
			expect(pts.every((p) => Math.abs(p.x - f) >= away)).toBe(true);
		}
		expect(nearestPoint(pts, 0)).toBe(0);
		expect(nearestPoint(pts, 1)).toBe(15);
	});

	it('MA-459 AC16: the arrow keys go from one balance to the next and stop at the ends', () => {
		expect(stepPoint(3, 'ArrowRight', 16)).toBe(4);
		expect(stepPoint(3, 'ArrowUp', 16)).toBe(4);
		expect(stepPoint(3, 'ArrowLeft', 16)).toBe(2);
		expect(stepPoint(3, 'ArrowDown', 16)).toBe(2);
		expect(stepPoint(0, 'ArrowLeft', 16)).toBe(0);
		expect(stepPoint(15, 'ArrowRight', 16)).toBe(15);
		expect(stepPoint(9, 'Home', 16)).toBe(0);
		expect(stepPoint(9, 'End', 16)).toBe(15);
		expect(stepPoint(9, 'Enter', 16)).toBeUndefined();
	});

	it('MA-459 AC16: a reading held past a shorter range’s end is its last balance', () => {
		expect(reading(html({ section: isa, range: '1y', reading: 12 }))).toContain('Today, Mon 21 Dec 2026');
	});

	it('MA-459 AC8: a balance with no money in on record reads the balance alone', () => {
		const [first, last] = [point(isa, 0), point(isa, -1)].map(({ day, label: l, balance, y }) => ({
			day,
			label: l,
			balance,
			y
		}));
		if (!first || !last) throw new Error('two balances');
		const bare: CurveSection = { ...isa, points: [first, last], steps: [], marks: [] };
		const h = html({ section: bare });
		expect(reading(h)).toBe('Today, Mon 21 Dec 2026 Balance £27,060');
		expect(attr(h, 'aria-valuetext')).toBe('Mon 21 Dec 2026, balance £27,060');
		expect(readsAcross(bare, 200, false)).toBe(true);
	});

	it('MA-459 AC16: exactly what went in is no gain or loss; a gain with no percentage is said in money', () => {
		const p = point(isa, -1);
		const nil: CurvePoint = { ...p, gain: { word: 'Gain', fig: { amount: '0', currency: 'GBP' }, pct: '0.0%' } };
		expect(pointSaid(nil, false)).toContain('no gain or loss');
		const bare: CurvePoint = {
			...p,
			gain: { word: 'Gain', fig: { amount: '20', currency: 'GBP', pre: '▲ ' }, up: true }
		};
		expect(pointSaid(bare, false)).toContain('up £20');
		expect(pointSaid(bare, true)).toBe('Mon 21 Dec 2026, amounts hidden, up');
	});

	it('MA-459 AC16: a last balance before today is named by its day alone', () => {
		expect(dayText(point(isa, -2), pick(isa, 'all'))).toBe('Sat 5 Dec 2026');
	});
});

describe('the range switch', () => {
	it('MA-459 AC16: five ranges, All pressed, each with its test id', () => {
		const h = html({ section: isa });
		expect(count(h, `data-testid="${TestIDs.curveRange}"`)).toBe(5);
		expect(/aria-pressed="true"[^>]*data-range="all"/.test(h)).toBe(true);
		expect(count(h, 'aria-pressed="true"')).toBe(1);
	});

	it('MA-459 AC16: a range with one balance is struck, still reached by the keys, and says why when pressed', () => {
		const h = html({ section: gia });
		const button = /<button[^>]*data-range="1m"[^>]*>/.exec(h)?.[0] ?? '';
		expect(button).toContain('bc-off');
		expect(button).toContain('aria-disabled="true"');
		expect(button).toContain(`aria-label="1M: ${NONE}"`);
		expect(button).toContain(`title="${NONE}"`);
		expect(button).not.toMatch(/ disabled/);
		expect(words(h)).not.toContain(NONE);
		expect(words(html({ section: gia, asked: '1m' }))).toContain(`1M: ${NONE}.`);
		expect(offText(pick(gia, 'all'))).toBe('All');
	});

	it('MA-459 AC16: a struck range is never drawn, whatever asks for it', () => {
		expect(rangeOf(gia, '1m')?.id).toBe('all');
		expect(rangeOf({ ...isa, start: '6m' }, undefined)?.id).toBe('6m');
		expect(rangeOf({ ...gia, start: '1m' }, undefined)?.id).toBe('all');
		expect(rangeOf({ ...gia, ranges: [] }, 'all')).toBeUndefined();
		// With nothing to draw the title and the foot still stand, and no slider.
		expect(html({ section: { ...gia, ranges: [] } })).not.toContain('role="slider"');
	});

	it('MA-459 AC16: under a range the page says what it did, the gain with ▲; All says nothing', () => {
		const h = words(html({ section: isa, range: '1y' }));
		expect(h).toContain('From £19,240 on Mon 5 Jan 2026: £5,500 paid in, and the investments gained ▲ £2,320 .');
		expect(html({ section: isa })).not.toContain('bc-sum');
		expect(bitsSaid([{ text: 'a ' }, {}], false)).toBe('a ');
	});

	it('MA-459 AC16: the title is a heading at the page’s own level', () => {
		expect(html({ section: isa })).toContain('<h3 class="mp-hl');
		expect(html({ section: isa, level: 2 })).toContain('<h2 class="mp-hl');
	});
});

describe('Hide amounts', () => {
	it('MA-459 AC16: no digit after a currency sign anywhere, attributes included, on any range or balance', () => {
		for (const s of [isa, gia, demat])
			for (const r of s.ranges)
				for (const read of [undefined, 0, 1]) {
					const h = html({ section: s, range: r.id, on: true, ...(read === undefined ? {} : { reading: read }) });
					expect(h).not.toMatch(/[£₹$€]\s?\d/);
					// Nor the bare amounts, with or without their commas.
					for (const p of s.points) {
						const n = p.balance.amount;
						expect(h).not.toContain(n);
						expect(h).not.toContain(n.replace(/\B(?=(\d{3})+$)/g, ','));
					}
				}
	});

	it('MA-459 AC16: the day, the percentage and the shape stay, and it is spoken so', () => {
		const h = html({ section: isa, range: '1y', on: true });
		expect(reading(h)).toBe('Today, Mon 21 Dec 2026 Balance £•••• Money in, net £•••• Gain ▲ £•••• 19.0%');
		expect(attr(h, 'aria-valuetext')).toBe('Mon 21 Dec 2026, amounts hidden, up 19.0%');
		expect(words(h)).toContain('£•••• £••••');
		expect(words(h)).toContain('From amount hidden on Mon 5 Jan 2026');
		const path = (s: string) => /class="bc-line[^"]*" d="([^"]*)"/.exec(s)?.[1];
		expect(path(h)).toBe(path(html({ section: isa, range: '1y' })));
	});
});

describe('every width', () => {
	const WIDTHS = [248, 326, 390, 700, 1200];

	it('MA-459 AC16: the dates never touch; the first and Today always print', () => {
		for (const w of WIDTHS) {
			const xs = pick(isa, 'all').xs;
			const printed = dateLabels(xs, w - gutterOf(isa, false));
			const at = printed.map((d) => d.tick.label);
			expect(at[0]).toBe('Jul 2023');
			expect(at.at(-1)).toBe('Today');
			expect(printed.at(-1)?.anchor).toBe('end');
			if (w >= 700) expect(at).toEqual(xs.map((x) => x.label));
		}
		expect(dateLabels([], 300)).toEqual([]);
	});

	it('MA-459 AC16: the gutter holds the widest label of any range, so the plot never moves with the range', () => {
		const long = {
			...demat,
			ranges: [...demat.ranges, range('1y', '1Y', '2025-12-21', { ys: amounts(['₹12.5 Cr', 0.5]) })]
		};
		expect(gutterOf(isa, false)).toBeGreaterThanOrEqual(40);
		expect(gutterOf(long, false)).toBeGreaterThan(gutterOf(demat, false));
		expect(gutterOf({ ...isa, ranges: [] }, false)).toBe(40);
	});

	it('MA-459 AC16: the reading’s figures stack when they would not fit side by side, never overflow', () => {
		// The board's phone: 390 px of page, 326 px of card.
		expect(readsAcross(isa, 326, false)).toBe(true);
		expect(readsAcross(isa, 248, false)).toBe(false);
		expect(html({ section: isa, width: 248 })).toContain('bc-stack');
		expect(html({ section: isa, width: 326 })).not.toContain('bc-stack');
		const crore = section({
			ccy: 'INR',
			bal: [
				['2026-01-05', 111234567],
				['2026-12-21', 123456789]
			],
			flow: [['2026-01-05', 100000000]],
			ranges: [range('all', 'All', '2026-01-05')]
		});
		expect(readsAcross(crore, 326, false)).toBe(false);
		expect(readsAcross(crore, 326, true)).toBe(true);
	});

	it('MA-459 AC16: many balances on a narrow plot draw small dots that do not run together', () => {
		expect(smallDots(16, 280)).toBe(false);
		expect(smallDots(60, 280)).toBe(true);
		expect(html({ section: isa, width: 200 })).toContain('bc-small');
	});
});

describe('the component’s own rules', () => {
	const source = readFileSync(fileURLToPath(new URL('./BalanceCurve.svelte', import.meta.url)), 'utf8');
	const style = source.slice(source.indexOf('<style>'));

	it('MA-459 AC16: colours are tokens, and no words are drawn in the SVG', () => {
		expect(style).toContain('var(--mp-chart-line)');
		expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
		expect(source).not.toContain('<text');
	});

	it('MA-459 AC16: a struck range keeps the pointer, which the tokens take off an aria-disabled control', () => {
		const off = /\.bc-off \{([^}]*)\}/.exec(style)?.[1] ?? '';
		expect(off).toContain('line-through');
		expect(off).toContain('pointer-events: auto');
	});

	it('MA-459 AC16: the cursor glides only where motion is welcome', () => {
		const before = style.slice(0, style.indexOf('prefers-reduced-motion: no-preference'));
		expect(before.length).toBeLessThan(style.length);
		expect(before).not.toContain('transition');
	});
});
