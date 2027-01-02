/** How a pension grew (MA-471, option 1a; board Web v5 · A pension 1a), laid out from what the api sends. Every name and
 * figure here is made up; the api's own documents are drawn in `pension-golden.test.ts`. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import type { GrewPart, GrewPoint, GrewRange, GrewSection } from '#lib/wealth/pension.ts';
import {
	between,
	datesOf,
	downTo,
	FOOT,
	gutterOf,
	keyPoint,
	layersOf,
	namesOf,
	offText,
	partsAt,
	pointSaid,
	rangeOf,
	readsTall,
	shapesOf,
	smooth,
	TOP,
	type Layers
} from './grew.ts';
import GrewCases from './GrewCases.svelte';

const fig = (amount: number, pre?: string) => ({
	amount: String(amount),
	currency: 'GBP' as const,
	...(pre === undefined ? {} : { pre })
});

/** One value: how far across, what it was worth, what was paid in since the first (unknown when absent). */
type Row = readonly [x: number, value: number, paid?: number];

/** A range over values from nothing to `top`, its three parts worked out here as the api works them out. */
function rangeFrom(rows: readonly Row[], top: number, more: Partial<GrewRange> = {}): GrewRange {
	const start = rows[0]?.[1] ?? 0;
	const newest = rows.at(-1)?.[1] ?? 0;
	const told = rows.some((r) => r[2] !== undefined);
	return {
		id: '5y',
		label: '5Y',
		over: 'In 5 years',
		change: fig(Math.abs(newest - start)),
		word: newest < start ? 'less' : 'more',
		said: [{ fig: fig(start) }, { text: ' then, ' }, { fig: fig(newest) }, { text: ' now' }],
		...(told ? { baseY: start / top } : {}),
		xs: [
			{ at: 0, label: '2022' },
			{ at: 0.03, label: '2023' },
			{ at: 0.5, label: '2024' },
			{ at: 1, label: '2026' }
		],
		ys: [
			{ at: 0, label: '£0', amount: true },
			{ at: 1, label: '£10k', amount: true }
		],
		foot: [{ text: 'Drag along the graph to read any month.' }],
		points: rows.map(([x, value, paid], i): GrewPoint => {
			const base: GrewPoint = {
				day: `202${String(i)}-12-23`,
				label: `Day ${String(i + 1)}`,
				x,
				y: value / top,
				fig: fig(value),
				note: i === rows.length - 1 ? 'that day' : 'that day, read off the picture'
			};
			if (paid === undefined) return base;
			const grew = value - start - paid;
			const parts: GrewPart[] = [
				{ kind: 'base', label: 'There 5 years ago', fig: fig(start), share: 0.3 },
				{ kind: 'paid', label: 'Paid in since', fig: fig(paid, i === 1 ? '≈ ' : undefined), share: 0.4 },
				{
					kind: 'grew',
					label: grew < 0 ? 'Lost by investing' : 'Grown by investing',
					fig: fig(Math.abs(grew), `${i === 1 ? '≈ ' : ''}${grew < 0 ? '▼ ' : '▲ '}`),
					up: grew >= 0,
					share: 0.3
				}
			];
			return { ...base, paidY: (start + paid) / top, parts };
		}),
		...more
	};
}
const OFF: GrewRange = {
	id: '3m',
	label: '3M',
	off: 'the first value on record is Mon 6 Jan 2025',
	over: '',
	said: [],
	xs: [],
	ys: [],
	foot: [],
	points: []
};
const sectionOf = (...ranges: GrewRange[]): GrewSection => ({
	kind: 'grew',
	title: 'How it grew',
	start: '5y',
	ranges,
	aria: 'What the pension was worth over 5 years.'
});

const UP = rangeFrom(
	[
		[0, 2000, 0],
		[0.4, 4000, 1500],
		[1, 9000, 4000]
	],
	10000
);
const FELL = rangeFrom(
	[
		[0, 3000, 0],
		[0.5, 4200, 2500],
		[1, 4000, 5000]
	],
	10000
);
/** What was paid in is known only as a total: at its two ends, on no day between (MA-471, the contract's section 3). */
const TOTAL = rangeFrom(
	[
		[0, 2000, 0],
		[0.3, 3500],
		[0.7, 6500],
		[1, 9000, 4000]
	],
	10000
);
const LINE = rangeFrom(
	[
		[0, 2000],
		[0.5, 5000],
		[1, 9000]
	],
	10000
);
const PLOT = { width: 600, height: 316 };

const clean = (html: string) => html.split(/<!--[^>]*-->/).join('');
const html = (props: Record<string, unknown>) => clean(render(GrewCases, { props }).body);
const words = (h: string) =>
	h
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
const attr = (h: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(h)?.[1];
const reading = (h: string) =>
	words(new RegExp(`data-testid="${TestIDs.curveReading}">([\\s\\S]*?)</div>`).exec(h)?.[1] ?? '');
const made = (h: string) => words(/class="grw-parts[^"]*">([\s\S]*?)<p class/.exec(h)?.[1] ?? '');

describe('MA-471: the line', () => {
	it('MA-471 AC2: passes through every value, wherever they fall in time, and never beyond two neighbours', () => {
		const ps = [
			{ x: 0, y: 0.2 },
			{ x: 0.1, y: 0.25 },
			{ x: 0.7, y: 0.9 },
			{ x: 0.75, y: 0.6 },
			{ x: 1, y: 0.6 }
		];
		const at = smooth(ps);
		for (const p of ps) expect(at(p.x)).toBeCloseTo(p.y, 9);
		for (let i = 0; i < ps.length - 1; i++) {
			const [a, b] = [ps[i], ps[i + 1]];
			if (!a || !b) continue;
			for (let k = 0; k <= 50; k++) {
				const y = at(a.x + ((b.x - a.x) * k) / 50);
				expect(y).toBeGreaterThanOrEqual(Math.min(a.y, b.y) - 1e-9);
				expect(y).toBeLessThanOrEqual(Math.max(a.y, b.y) + 1e-9);
			}
		}
	});

	it('MA-471 AC2: one value, two on one day and none are drawn without a figure that is not a number', () => {
		expect(smooth([{ x: 0, y: 0.4 }])(0.7)).toBe(0.4);
		expect(smooth([])(0.5)).toBe(0);
		const twice = smooth([
			{ x: 0, y: 0.4 },
			{ x: 0, y: 0.8 },
			{ x: 1, y: 0.6 }
		]);
		expect([twice(0), twice(1)]).toEqual([0.4, 0.6]);
	});
});

describe('MA-471: what lies under it', () => {
	it('MA-471 AC5: what was there and paid in reach the line’s height only as far as the money did; the rest is growth', () => {
		const { told, value } = layersOf(UP);
		expect(told).toHaveLength(1);
		expect([told[0]?.from, told[0]?.to, told[0]?.base]).toEqual([0, 1, 0.2]);
		expect(told[0]?.paid[0]).toBeCloseTo(0.2, 9);
		expect(told[0]?.paid.at(-1)).toBeCloseTo(0.6, 9);
		expect(value.at(-1)).toBeCloseTo(0.9, 9);
		// straight between the days it is known on
		expect(told[0]?.paid[32]).toBeCloseTo(0.2 + 0.15 / 2, 9);
		const s = shapesOf(layersOf(UP), PLOT);
		for (const d of Object.values(s)) expect(d).not.toMatch(/NaN|Infinity|undefined/);
		expect(s.value.startsWith(`M0.0 ${downTo(0.2, 316).toFixed(1)}`)).toBe(true);
		expect(s.value.endsWith(`600.0 ${downTo(0.9, 316).toFixed(1)}`)).toBe(true);
	});

	it('MA-471 AC2: known only as a total, nothing is filled: the line stands alone', () => {
		expect(layersOf(TOTAL).told).toEqual([]);
		expect(shapesOf(layersOf(TOTAL), PLOT)).toMatchObject({ base: '', paid: '', up: '', down: '', paidLine: '' });
		expect(namesOf(layersOf(TOTAL), PLOT)).toEqual([]);
		expect(layersOf(LINE).told).toEqual([]);
	});

	it('MA-471 AC2: filled only between two values side by side that both say what was paid in', () => {
		const part = layersOf(
			rangeFrom(
				[
					[0, 2000, 0],
					[0.2, 3000, 800],
					[0.5, 5000],
					[0.8, 7000, 3000],
					[1, 9000, 4000]
				],
				10000
			)
		);
		expect(part.told.map((t) => [t.from, t.to])).toEqual([
			[0, 0.2],
			[0.8, 1]
		]);
	});

	it('MA-471 AC2: the names are written where they fit clear of the lines, and nowhere else', () => {
		expect(namesOf(layersOf(UP), PLOT).map((n) => n.text)).toEqual(['At the start', 'Paid in', 'Growth']);
		// a loss has no growth to name
		expect(namesOf(layersOf(FELL), PLOT).map((n) => n.text)).toEqual(['At the start', 'Paid in']);
		expect(namesOf(layersOf(UP), { width: 40, height: 316 })).toEqual([]);
		expect(namesOf(layersOf(UP), { width: 0, height: 316 })).toEqual([]);
		const thin = rangeFrom(
			[
				[0, 200, 0],
				[1, 9000, 8700]
			],
			10000
		);
		expect(namesOf(layersOf(thin), PLOT).map((n) => n.text)).toEqual(['Paid in']);
		for (const n of namesOf(layersOf(UP), PLOT)) {
			expect(n.top).toBeGreaterThan(TOP);
			expect(n.top).toBeLessThan(316 - FOOT);
		}
	});

	it('MA-471 AC2: moving from one range to the next starts at the one left and ends at the one chosen', () => {
		const [a, b] = [layersOf(UP), layersOf(FELL)];
		const near = (x: Layers, y: Layers) => {
			expect(x.value[80]).toBeCloseTo(y.value[80] ?? NaN, 9);
			expect(x.told[0]?.paid[80]).toBeCloseTo(y.told[0]?.paid[80] ?? NaN, 9);
			expect(x.told[0]?.base).toBeCloseTo(y.told[0]?.base ?? NaN, 9);
		};
		near(between(a, b, 0), a);
		near(between(a, b, 1), b);
		// a range with nothing told lands as it is
		expect(between(a, layersOf(LINE), 0.5).told).toEqual([]);
		expect(between(layersOf(LINE), b, 0.5).told).toEqual(b.told);
	});
});

describe('MA-471: the scale, the dates and the ranges', () => {
	it('MA-471 AC2: dates stay inside the plot and never touch', () => {
		const at = datesOf(UP.xs, 300);
		expect(at.map((d) => [d.label, d.anchor])).toEqual([
			['2022', 'start'],
			['2024', 'mid'],
			['2026', 'end']
		]);
		expect(datesOf([], 300)).toEqual([]);
	});

	it('MA-471 AC2: the scale keeps one width at every range, wide enough for the longest label', () => {
		const long = { ...LINE, id: 'all' as const, ys: [{ at: 1, label: '₹12,34,56,789', amount: true }] };
		expect(gutterOf(sectionOf(UP), false)).toBe(54);
		expect(gutterOf(sectionOf(UP, long), false)).toBeGreaterThan(80);
	});

	it('MA-471 AC2: opens on the range asked for, else the api’s, else the last that can be drawn', () => {
		const all = { ...LINE, id: 'all' as const, label: 'All' };
		const s = sectionOf(OFF, UP, all);
		expect(rangeOf(s, 'all')?.id).toBe('all');
		expect(rangeOf(s, undefined)?.id).toBe('5y');
		expect(rangeOf(s, '3m')?.id).toBe('5y');
		expect(rangeOf(sectionOf(OFF, all), undefined)?.id).toBe('all');
		expect(rangeOf(sectionOf(OFF), undefined)).toBeUndefined();
		expect([offText(OFF), offText(UP)]).toEqual(['3M: the first value on record is Mon 6 Jan 2025', '5Y']);
	});

	it('MA-471 AC2: the keys move a value, a year of months, or to an end, and leave the rest to the page', () => {
		expect(
			['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Tab'].map((k) => keyPoint(30, k, 61))
		).toEqual([29, 31, 0, 60, 42, 18, undefined]);
		expect([keyPoint(3, 'PageDown', 5), keyPoint(3, 'PageUp', 5)]).toEqual([0, 4]);
	});

	it('MA-471 AC2: the reading has a second line’s room only where one of its values needs it', () => {
		expect(readsTall(UP, 600, false)).toBe(false);
		expect(readsTall(UP, 260, false)).toBe(true);
		expect(readsTall({ ...UP, change: undefined } as unknown as GrewRange, 600, true)).toBe(false);
	});
});

describe('MA-471: the graph as a member reads it', () => {
	it('MA-471 AC2: at rest it says what it moved by over the range, and what that was made of', () => {
		const h = html({ section: sectionOf(OFF, UP) });
		expect(reading(h)).toBe('In 5 years £7,000 more £2,000 then, £9,000 now');
		expect(made(h)).toBe('There 5 years ago £2,000 Paid in since £4,000 Grown by investing ▲ £3,000');
		expect(attr(h, 'aria-valuetext')).toBe(
			'Day 3, £9,000 that day; there 5 years ago £2,000; paid in since £4,000; grown by investing £3,000'
		);
		expect(words(h)).toContain('Drag along the graph to read any month.');
	});

	it('MA-471 AC2: reading a day puts its value over the graph, its note, and its own three parts under it', () => {
		const h = html({ section: sectionOf(UP), reading: 1 });
		expect(reading(h)).toBe('Day 2 £4,000 that day, read off the picture');
		expect(made(h)).toBe('There 5 years ago £2,000 Paid in since ≈ £1,500 Grown by investing ≈ ▲ £500');
		expect(attr(h, 'aria-valuetext')).toContain('paid in since about £1,500; grown by investing about £500');
	});

	it('MA-471 AC2: a day whose paid-in money is not known leaves the bar and its figures as they are at rest', () => {
		const rest = html({ section: sectionOf(TOTAL) });
		const read = html({ section: sectionOf(TOTAL), reading: 1 });
		expect(reading(read)).toBe('Day 2 £3,500 that day, read off the picture');
		expect(made(rest)).toContain('Paid in since £4,000');
		expect(made(read)).toBe(made(rest));
		expect(rest).not.toContain('a-paid');
		expect(rest).toContain('l-value');
		const [day, newest] = [TOTAL.points[1], TOTAL.points[3]];
		expect(partsAt(TOTAL, day)).toBe(newest?.parts);
		expect(partsAt(TOTAL, undefined)).toBe(newest?.parts);
		expect(partsAt(LINE, day)).toEqual([]);
	});

	it('MA-471 AC5: a loss is striped, has a triangle down and says lost, never by colour alone', () => {
		const h = html({ section: sectionOf(FELL) });
		expect(made(h)).toContain('Lost by investing ▼ £4,000');
		expect(h).toMatch(/class="a-down[^"]*"[^>]*fill="url\(#[^"]*-loss\)"/);
		expect(h).toMatch(/class="grew [^"]*\bdown\b[^"]*"/);
	});

	it('MA-471 AC2: values alone are a line with no parts, no bar and no names', () => {
		const h = html({ section: sectionOf(LINE) });
		expect(h).toContain('l-value');
		expect(h).not.toMatch(/a-base|grw-made|grw-n /);
		expect(attr(h, 'aria-valuetext')).toBe('Day 3, £9,000 that day');
	});

	it('MA-471 AC2: a range with no values is struck, says why when it is read or pressed, and keeps the pointer', () => {
		const h = html({ section: sectionOf(OFF, UP), asked: '3m' });
		expect(h).toMatch(/aria-disabled="true"[^>]*aria-label="3M: the first value on record is Mon 6 Jan 2025"/);
		expect(words(h)).toContain('3M: the first value on record is Mon 6 Jan 2025.');
		expect(html({ section: sectionOf(OFF, UP) })).not.toContain('Jan 2025.</p>');
		expect(html({ section: sectionOf(OFF) })).not.toContain('role="slider"');
	});

	it('MA-471 AC2: with amounts hidden no amount is left in the text, a title, an aria label or an attribute', () => {
		for (const section of [sectionOf(OFF, UP), sectionOf(FELL), sectionOf(TOTAL), sectionOf(LINE)])
			for (const read of [undefined, 0, 1, 2]) {
				const h = html({ section, on: true, ...(read === undefined ? {} : { reading: read }) });
				expect(h).not.toMatch(/[£₹$€]\s?\d/);
				for (const p of section.ranges.flatMap((r) => r.points))
					for (const f of [p.fig, ...(p.parts ?? []).map((x) => x.fig)].filter((x) => x.amount.length > 2)) {
						expect(h).not.toContain(`"${f.amount}"`);
						expect(h).not.toContain(Number(f.amount).toLocaleString('en-GB'));
					}
			}
		const h = html({ section: sectionOf(UP), on: true, reading: 1 });
		expect(reading(h)).toMatch(/^Day 2 .*that day, read off the picture$/);
		expect(attr(h, 'aria-valuetext')).toBe('Day 2, amount hidden, that day, read off the picture');
		for (const p of UP.points) expect(pointSaid(p, true)).not.toMatch(/\d{3}/);
	});
});

describe('MA-471: the graph’s own rules', () => {
	const sources = ['GrewCurve', 'GrewPartMark', 'OneValue', 'PaysIncome', 'PensionDetails'].map(
		(n) => [n, readFileSync(fileURLToPath(new URL(`./${n}.svelte`, import.meta.url)), 'utf8')] as const
	);

	it.each(sources)(
		'MA-471 AC2: %s takes its colours from the tokens, and moves only where motion is welcome',
		(_, s) => {
			const style = s.slice(s.indexOf('<style>'));
			expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
			const at = style.indexOf('prefers-reduced-motion: no-preference');
			expect(at < 0 ? style : style.slice(0, at)).not.toMatch(/animation:|transition:/);
		}
	);

	it('MA-471 AC2: an up or down swipe that starts on the graph still scrolls the page', () => {
		expect(sources[0]?.[1]).toContain('touch-action: pan-y');
	});
});
