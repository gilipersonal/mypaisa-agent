import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GraphCol } from '#lib/wealth/picture.ts';
import Cases from './graph-cases.svelte';
import { bareFig, endsOf, inOneRow, keysOf, longFigs, readOf, signOf, toneOf } from './graph-columns.ts';
import {
	aheadOf,
	backOf,
	curveMove,
	gone,
	grewMove,
	matrixOf,
	movedTo,
	pinned,
	STILL,
	todayAt,
	upBy,
	veiled
} from './graph-move.ts';
import { travel } from './graph-travel.ts';
import { dayShort, linesOn, onTheYear, runDays, runTitle, swatchOf, valuesOf, widestOf } from './graph-rows.ts';
import { account, pension, type HeldSheet } from './graph-samples.ts';

const draw = (sheet: HeldSheet, more: { lit?: string; tried?: number; masked?: boolean } = {}): string =>
	render(Cases, { props: { sheet, ...more } }).body;
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
/** What is seen, and what a screen reader hears. */
const told = (html: string): string =>
	[words(html), ...[...html.matchAll(/aria-(?:label|valuetext)="([^"]*)"/g)].map((m) => m[1])].join(' | ');
const count = (html: string, part: string): number => html.split(part).length - 1;

const curve = account().sections.find((s) => s.kind === 'curve');
const grew = pension().sections.find((s) => s.kind === 'grew');
if (!curve || !grew) throw new Error('the samples have no graph');
const range = (id: string) => {
	const r = curve.ranges.find((q) => q.id === id);
	if (!r) throw new Error(id);
	return r;
};
const col = (more: Partial<GraphCol>): GraphCol => ({
	key: 'gain',
	label: '',
	fig: { amount: '10', currency: 'GBP' },
	low: 0.2,
	high: 0.6,
	...more
});

describe('MA-489 1a: one drawing, moved from range to range', () => {
	it('puts a balance where the other range’s own window has it, and back', () => {
		const move = curveMove(range('all'), range('6m'));
		expect(movedTo(move, { x: 1, y: 1 / 1.25 })).toEqual({
			x: expect.closeTo(1, 9) as number,
			y: expect.closeTo(0.3 / 0.4, 9) as number
		});
		const there = movedTo(move, { x: 0.3, y: 0.4 });
		expect(movedTo(backOf(move), there).x).toBeCloseTo(0.3, 9);
		expect(movedTo(backOf(move), there).y).toBeCloseTo(0.4, 9);
		expect(gone(movedTo(move, { x: 0, y: 0 }))).toBe(true);
		expect(pinned({ x: 0.5, y: 1 })).toBe('translate(50.000%, 0.000%)');
	});

	it('draws the line, its dots and the lines of the scale at one height', () => {
		// twice as tall and half a plot down: what stood three quarters up stands at the top, and a half at the middle
		const move = { sx: 1, dx: 0.25, sy: 2, dy: -0.5 };
		const [, , , sy, dx, dy] = matrixOf(move)
			.replace(/[^-\d., ]/g, '')
			.split(', ')
			.map(Number);
		for (const y of [0.25, 0.5, 0.75]) {
			const up = movedTo(move, { x: 0, y }).y;
			// down a box 1000 tall, as an svg counts
			expect((sy ?? 0) * 1000 * (1 - y) + (dy ?? 0)).toBeCloseTo(1000 * (1 - up), 6);
			expect(upBy(move)(y)).toBeCloseTo(up, 9);
		}
		expect(dx).toBe(250);
		expect(movedTo(move, { x: 0, y: 0.75 }).y).toBe(1);
		expect(pinned({ x: 0.5, y: 0.25 })).toBe('translate(50.000%, 75.000%)');
	});

	it('finds a pension’s move from the values both ranges hold', () => {
		const year = grew.ranges.find((r) => r.id === '1y')?.points ?? [];
		const move = grewMove(valuesOf(grew), year);
		for (const p of year) {
			const home = valuesOf(grew).find((q) => q.day === p.day);
			const at = movedTo(move, home ?? { x: 9, y: 9 });
			expect(at.x).toBeCloseTo(p.x, 6);
			expect(at.y).toBeCloseTo(p.y, 6);
		}
		expect(grewMove(valuesOf(grew), [])).toEqual(STILL);
	});

	it('hidden, stands two lines alike whose sizes differ', () => {
		const low = [0.1, 0.15, 0.2].map((y, i) => ({ x: i / 2, y }));
		const high = [0.5, 0.7, 0.9].map((y, i) => ({ x: i / 2, y }));
		const seen = (all: typeof low) => all.map((p) => movedTo(veiled(STILL, all), p).y.toFixed(6));
		expect(seen(low)).toEqual(seen(high));
	});

	it('goes on from today to ten years on', () => {
		expect(todayAt(valuesOf(grew))).toBeCloseTo(730 / (730 + 3652.5), 6);
		const way = aheadOf({ x: 0.2, y: 0.5 }, 0.9);
		expect(way[0]).toEqual({ x: 0.2, y: 0.5 });
		expect(way.at(-1)?.x).toBeCloseTo(1, 9);
		expect(way.at(-1)?.y).toBeCloseTo(0.9, 9);
	});
});

describe('MA-489 1a: a column that changes', () => {
	const from = { from: 0.2, to: 0.6, still: false };
	const column = (reduced = false, tall = 200) => {
		vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
		const plays: [frames: Keyframe[], how: KeyframeAnimationOptions][] = [];
		const node = {
			parentElement: { clientHeight: tall },
			animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => plays.push([frames, how])
		} as unknown as HTMLElement;
		return { plays, at: travel(node, from) };
	};
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('goes from where it stood to where it stands, once', () => {
		const { plays, at } = column();
		at.update({ from: 0.1, to: 0.9, still: false });
		// its top was three tenths of 200 px lower, and it was half as tall
		expect(plays[0]?.[0]).toEqual([{ transform: 'translateY(60.0px) scaleY(0.5000)' }, { transform: 'none' }]);
		expect(plays[0]?.[1].duration).toBeGreaterThan(0);
		at.update({ from: 0.1, to: 0.9, still: false });
		expect(plays).toHaveLength(1);
		at.update(from);
		expect(plays[1]?.[0][0]).toEqual({ transform: 'translateY(-60.0px) scaleY(2.0000)' });
	});

	it('is simply there under a finger or Reduce Motion, and moves from there after', () => {
		const calm = column(true);
		calm.at.update({ from: 0.1, to: 0.9, still: false });
		expect(calm.plays).toEqual([]);
		const { plays, at } = column();
		at.update({ from: 0, to: 0.5, still: true });
		expect(plays).toEqual([]);
		at.update({ from: 0, to: 1, still: false });
		expect(plays[0]?.[0][0]).toEqual({ transform: 'translateY(100.0px) scaleY(0.5000)' });
	});

	it('has nothing to move while it has no height', () => {
		const flat = column(false, 0);
		flat.at.update({ from: 0, to: 1, still: false });
		const { plays, at } = column();
		at.update({ from: 0.5, to: 0.5, still: false });
		expect([...flat.plays, ...plays]).toEqual([]);
	});
});

describe('MA-489 1a: the columns at a graph’s end', () => {
	const { draw: reads } = account().picture;

	it('are the range’s own, or the point’s while it is read', () => {
		expect(readOf(reads, 'all').at(-1)?.fig.amount).toBe('10000');
		expect(readOf(reads, 'all', '2025-12-31').at(-1)?.fig.amount).toBe('7600');
		expect(readOf(reads, 'all', '1999-01-01')).toEqual(readOf(reads, 'all'));
		expect(readOf(reads, '5y')).toEqual([]);
		expect(keysOf(reads, 'all')).toEqual(['in', 'out', 'gain', 'now']);
		expect(keysOf(reads, '6m')).toEqual(['then', 'in', 'out', 'gain', 'now']);
	});

	it('sign money out as taken away, and what was paid in as added to what was there', () => {
		const pre = (id: string) => readOf(reads, id).map((c) => c.fig.pre);
		expect(pre('all')).toEqual([undefined, '−', '▲ ', undefined]);
		expect(pre('6m')).toEqual([undefined, '+', '−', '▲ ', undefined]);
		expect(readOf(reads, 'all', '2025-06-30')[1]?.fig.pre).toBeUndefined();
	});

	it('tell a loss by its arrow, since a false is never sent', () => {
		const loss = col({ fig: { amount: '10', currency: 'GBP', pre: '≈ ▼ ' } });
		expect([toneOf(loss), signOf(loss, false)]).toEqual(['down', '−']);
		expect(toneOf(col({ good: true }))).toBe('up');
		expect(toneOf(col({}))).toBe('more');
		expect(signOf(loss, true)).toBe('=');
		expect(bareFig({ amount: '1', currency: 'GBP', pre: '−' })).toEqual({ amount: '1', currency: 'GBP' });
	});

	it('draw only the top of a whole amount where the scale starts over nothing', () => {
		expect(endsOf(col({ key: 'now', low: 0, high: 0.9 }), false)).toMatchObject({ from: 0, to: 0.9, top: false });
		const cut = endsOf(col({ key: 'now', low: 0, high: 0.9 }), true);
		expect(cut.top).toBe(true);
		expect(cut.to - cut.from).toBeLessThan(0.02);
		expect(endsOf(col({}), true)).toMatchObject({ from: 0.2, to: 0.6, top: false });
		const none = endsOf(col({ low: 0.5, high: 0.5 }), false);
		expect(none.to - none.from).toBeGreaterThan(0);
	});

	it('are one row of a sum where it fits, else two by two', () => {
		const all = readOf(reads, 'all');
		expect(inOneRow(all, 700, false)).toBe(true);
		expect(inOneRow(all, 200, false)).toBe(false);
	});

	it('stand wider where two neighbours would touch: a figure with its pence, or two long names', () => {
		const four = (inFig: string, out: string, fell: string, now: string, name = 'Out') => [
			col({ key: 'in', label: 'Put in', fig: { amount: inFig, currency: 'GBP' } }),
			col({ key: 'out', label: name, fig: { amount: out, currency: 'GBP', pre: '−' } }),
			col({ label: 'Fell 4%', fig: { amount: fell, currency: 'GBP', pre: '▼ ' } }),
			col({ key: 'now', label: 'Now', fig: { amount: now, currency: 'GBP' } })
		];
		// what is there now is short, and what went in is not
		expect(longFigs(four('31204.55', '41.60', '702.95', '30460'), false)).toBe(true);
		expect(longFigs(four('9200', '40', '160', '9000'), false)).toBe(false);
		expect(longFigs(four('9200', '40', '160', '9000', 'Withdrawn'), false)).toBe(true);
		// hidden, a figure is as short as any other, and a pension's own places are wider
		expect(longFigs(four('31204.55', '41.60', '702.95', '30460'), true)).toBe(false);
		expect(longFigs(four('9200', '40', '160', '9000', 'Withdrawn'), false, 72)).toBe(false);
	});
});

describe('MA-489 1a: the few rows round a graph', () => {
	it('say a run, its days and a day in fewer words', () => {
		expect(runTitle([{ text: ' a month, 18 times' }])).toEqual([{ text: ' × 18 months' }]);
		expect(runDays('Tue 1 Jul 2025 to Tue 1 Dec 2026')).toBe('Jul 2025 to Dec 2026');
		expect(runDays('Tue 17 Jun 2025')).toBe('17 Jun 2025');
		expect(dayShort('Mon 21 Dec 2026')).toBe('21 Dec');
		expect(dayShort('Tue 1 Jul 2025 to Tue 1 Dec 2026')).toBe('Jul 2025 to Dec 2026');
		expect(swatchOf({ name: 'Cash in the account' }, 0)).toBe('shc');
	});

	it('know the widest range, and the days a year ends on', () => {
		expect(widestOf(grew)?.id).toBe('3y');
		expect(widestOf({ ...grew, ranges: [] })).toBeUndefined();
		const all = valuesOf(grew);
		expect(all.filter((p) => onTheYear(p, all.at(-1))).map((p) => p.day.slice(0, 4))).toEqual(['2024', '2025', '2026']);
	});

	it('drop a scale’s line that would touch the one under it or leave the plot', () => {
		const ys = [0, 0.1, 0.5, 1].map((at) => ({ label: String(at), at }));
		expect(linesOn(ys, upBy({ sy: 1, dy: 0 })).map((y) => y.label)).toEqual(['0', '0.5', '1']);
		expect(linesOn(ys, upBy({ sy: 2, dy: 0 })).map((y) => y.label)).toEqual(['0', '0.1', '0.5']);
	});
});

describe('MA-489 1a: an account’s graph drawn', () => {
	it('names each part of an account whole, on as many lines as it takes', () => {
		const css = readFileSync(fileURLToPath(new URL('../../../styles/picture.css', import.meta.url)), 'utf8');
		const rule = /\n\.gx-r > \.nm \{([^}]*)\}/.exec(css)?.[1] ?? '';
		// every other place in a row ends in an ellipsis
		expect(rule).toContain('white-space: normal');
		expect(rule).toContain('overflow: visible');
		expect(draw(account())).toMatch(/class="gx-r r4">(?:(?!<\/span>).)*<span class="nm">/s);
	});

	it('has a dot a balance, a column a figure, and its three tiles', () => {
		const text = words(draw(account()));
		for (const said of [
			'£10,000',
			'−£1,000',
			'▲ £1,000',
			'Put in',
			'Withdrawn',
			'Rose',
			'Inside this account · 2 parts'
		])
			expect(text).toContain(said);
		expect(text).toContain('£500 × 18 months');
		expect(text).toContain('Jul 2025 to Dec 2026');
		expect(text).toContain('All 2');
		expect(text).toContain('All 3');
	});

	it('follows the point being read', () => {
		const html = draw(account(), { lit: 'at:2025-12-31' });
		expect(html).toContain('aria-valuenow="2"');
		expect(words(html)).toContain('▼ £400');
	});

	it('strikes a range that cannot be drawn and says why', () => {
		const html = draw(account());
		expect(html).toContain('1M: one balance in the last month');
		expect(count(html, 'aria-disabled="true"')).toBe(1);
	});

	it('opens a long list of what is inside, and no list for a short one', () => {
		expect(words(draw(account(8)))).toContain('All 8');
		expect(words(draw(account(5)))).not.toContain('All 5');
	});

	it('stands a balance tried at its own height, and leaves the record’s past where it is', () => {
		const text = words(draw(account(), { tried: 0 }));
		expect(text).toContain('▼ £3,000');
		expect(text).toContain('Fell 10.0%');
		expect(draw(account(), { tried: 2 })).toContain('height: 100%');
	});
});

describe('MA-489 1a: a pension’s graph drawn', () => {
	it('says what was there, what it is more by and what is there, with its four tiles', () => {
		const text = words(draw(pension()));
		for (const said of [
			'£2,000',
			'+£6,000',
			'£8,000',
			'Newest values',
			'Each year to 23 Dec',
			'Yearly growth',
			'May pay later'
		])
			expect(text).toContain(said);
		expect(text).toContain('−£4,000');
		expect(text.indexOf('2026 ')).toBeLessThan(text.indexOf('−£4,000'));
	});

	it('goes on to ten years while a rate is tried', () => {
		const html = draw(pension(), { tried: 1 });
		expect(words(html)).toContain('In 10 years');
		expect(words(html)).toContain('£12,000');
		expect(html).toContain('gk-ahead');
	});

	it('leaves out a tile with nothing on record', () => {
		const sheet = pension();
		sheet.picture.facts = [];
		sheet.picture.draw = { kind: 'graph', of: 'pension', reads: sheet.picture.draw.reads };
		const text = words(draw(sheet));
		expect(text).not.toMatch(/Yearly growth|May pay later|Each year/);
		expect(text).toContain('Newest values');
	});
});

describe('MA-489 1a: a graph with amounts hidden', () => {
	it.each([
		['an account', account(), /10,?000|1,?000|7,?600|9,?000|50%|£5k/],
		['a pension', pension(), /8,?000|6,?000|2,?000|4,?000|5,?200|£5k/]
	])('%s says no amount or share, and draws no column', (_, sheet, amounts) => {
		for (const more of [{}, { lit: 'at:2025-12-31' }, { lit: 'gain' }]) {
			const html = draw(sheet, { masked: true, ...more });
			expect(told(html)).not.toMatch(amounts);
			expect(html).not.toContain('gk-cols');
			expect(count(html, 'class="gt"')).toBe(0);
			expect(told(html)).toMatch(/hidden/);
		}
	});
});
