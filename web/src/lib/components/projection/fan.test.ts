import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { StubHousehold } from '#lib/stub/household.ts';
import { expectAt, fanYear } from '#lib/stub/oracle.ts';
import { buildProjection } from '#lib/stub/projection.ts';
import type { Fan } from '#lib/wealth/projection.ts';
import { across, down, endLabels, fanRows, indexAt, midAt, placeMarks, scrubAt } from './fan.ts';
import { MONEY, VIEWS, moneyOf, viewOf } from './views.ts';

/** A fan drawn to £4.5m over 20 years, its figures made up for the layout's maths: a straight middle path, a band
 * 10% either side, and one mark of each shape. */
const points = Array.from({ length: 21 }, (_, n) => {
	const mid = 500_000 + n * 150_000;
	return { year: 2026 + n, low: String(mid - mid / 10), mid: String(mid), high: String(mid + mid / 10) };
});
const fan: Fan = {
	years: 20,
	currency: 'GBP',
	max: '4500000',
	points,
	lines: [],
	axis: [],
	marks: [
		{ id: 'saver', shape: 'tick', at: 0.5 },
		{ id: 'car', shape: 'dot', at: 2.2 },
		{ id: 'extension', shape: 'square', at: 3 },
		{ id: 'hdfc', shape: 'dot', at: 3.6, label: 'HDFC loan ends' }
	],
	aria: '',
	ariaPrivate: ''
};

describe('where the fan’s parts sit', () => {
	it('gives the chart one row a year, in years from today', () => {
		const rows = fanRows(fan);
		expect(rows).toHaveLength(21);
		expect(rows[0]).toEqual({ at: 0, low: 450000, mid: 500000, high: 550000 });
		expect(rows[20]).toEqual({ at: 20, low: 3150000, mid: 3500000, high: 3850000 });
	});

	it('MA-380 AC4: draws the household’s fan from Home’s own figure today, then the stored run', () => {
		const drawn = buildProjection(new StubHousehold(), 20, 'nominal', 'GBP').fan;
		const rows = fanRows(drawn);
		const start = expectAt('start').net_gbp;
		expect(rows[0]).toEqual({ at: 0, low: start, mid: start, high: start });
		const end = fanYear('base', drawn.points[20]?.year ?? 0);
		expect(rows[20]).toEqual({ at: 20, low: end.p10, mid: end.p50, high: end.p90 });
		expect(placeMarks(drawn).pills.map((p) => p.label)).toEqual(['HDFC loan ends']);
	});

	it('places a time across the plot and an amount down it, as the board does', () => {
		expect(across(fan, 0)).toBe('0.00%');
		expect(across(fan, 10)).toBe('50.00%');
		expect(down(fan, '4500000')).toBe('0.00%');
		expect(down(fan, 0)).toBe('100.00%');
		expect(down(fan, '1000000')).toBe('77.78%');
	});

	it('reads the middle path between two years, so a mark sits on the line', () => {
		const rows = fanRows(fan);
		expect(midAt(rows, 10)).toBe(2000000);
		expect(midAt(rows, 9.5)).toBe((1850000 + 2000000) / 2);
		expect(midAt(rows, 0)).toBe(500000);
		expect(midAt(rows, 25)).toBe(3500000);
		expect(midAt([], 3)).toBe(0);
	});

	it('sorts the marks by shape: dots and squares on the line, ticks on the axis, a few with words', () => {
		const marks = placeMarks(fan);
		expect(marks.dots.map((d) => d.id)).toEqual(['car', 'hdfc']);
		expect(marks.squares.map((s) => s.id)).toEqual(['extension']);
		expect(marks.ticks).toEqual([{ id: 'saver', left: across(fan, 0.5) }]);
		expect(marks.pills).toHaveLength(1);
		expect(marks.pills[0]?.label).toBe('HDFC loan ends');
		const hdfc = marks.dots[1];
		expect(hdfc).toEqual({ id: 'hdfc', left: marks.pills[0]?.left, top: marks.pills[0]?.top });
		// between the third year's £950,000 and the fourth's £1,100,000 on the plot
		expect(Number.parseFloat(hdfc?.top ?? '0')).toBeGreaterThan(Number.parseFloat(down(fan, 1100000)));
		expect(Number.parseFloat(hdfc?.top ?? '0')).toBeLessThan(Number.parseFloat(down(fan, 950000)));
	});

	it('labels the fan’s end: the top of the band, the middle path, the foot', () => {
		expect(endLabels(fan)).toEqual([
			{ id: 'high', top: down(fan, 3850000), fig: { amount: '3850000', currency: 'GBP' }, quiet: true },
			{ id: 'mid', top: down(fan, 3500000), fig: { amount: '3500000', currency: 'GBP' }, quiet: false },
			{ id: 'low', top: down(fan, 3150000), fig: { amount: '3150000', currency: 'GBP' }, quiet: true }
		]);
		expect(endLabels({ ...fan, points: [] })).toEqual([]);
	});

	it('reads the fan at a year for the call-out', () => {
		expect(scrubAt(fan, 10)).toEqual({
			left: '50.00%',
			right: '50.00%',
			topHigh: down(fan, 2200000),
			topLow: down(fan, 1800000),
			year: '2036',
			mid: { amount: '2000000', currency: 'GBP' },
			low: { amount: '1800000', currency: 'GBP' },
			high: { amount: '2200000', currency: 'GBP' },
			flip: false
		});
		expect(scrubAt(fan, 0)?.year).toBe('Today');
		expect(scrubAt(fan, 15)).toMatchObject({ left: '75.00%', right: '25.00%', flip: true });
		expect(scrubAt(fan, 21)).toBeUndefined();
	});

	it('finds the year a pointer is over', () => {
		expect(indexAt(0.5, 20)).toBe(10);
		expect(indexAt(0.52, 20)).toBe(10);
		expect(indexAt(-0.2, 20)).toBe(0);
		expect(indexAt(1.4, 30)).toBe(30);
	});

	it('keeps a fan with no marks plain', () => {
		const bare: Fan = { ...fan, marks: [] };
		expect(placeMarks(bare)).toEqual({ dots: [], squares: [], ticks: [], pills: [] });
	});
});

describe('the Projection’s menus', () => {
	it('offers Net worth, Plans and Budget forecast, and falls back to Net worth', () => {
		expect(VIEWS.map((v) => v.label)).toEqual(['Net worth', 'Plans', 'Budget forecast']);
		expect(viewOf('plans').label).toBe('Plans');
		expect(viewOf('plans').head).toBe('Each plan on a timeline');
		expect(viewOf('budget').head).not.toBe('');
		expect(viewOf('elsewhere').id).toBe('net');
	});

	it('offers each year’s money or today’s', () => {
		expect(MONEY.map((m) => m.label)).toEqual(['Nominal', 'Today’s money']);
		expect(moneyOf('today').id).toBe('today');
		expect(moneyOf('gold').id).toBe('nominal');
	});
});

describe('MA-390 AC: the fan’s line wipes in with the reveal, never behind the curtain', () => {
	const css = readFileSync(fileURLToPath(new URL('../../styles/projection.css', import.meta.url)), 'utf8');
	it('holds the fan’s wipe while the curtain is down', () => {
		expect(css).toMatch(/html\.mp-curtained \.fanplot,[\s\S]*?animation-play-state: paused/);
	});
});
