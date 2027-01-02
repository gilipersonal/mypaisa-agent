// MA-471, MA-459, MA-489, MA-501: the graph of a pension and of an investment account: one drawing moved from range to range,
// the columns at its end, its reading point, and what it gives away with amounts hidden. The records are made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import type { GraphCol } from '#lib/wealth/picture.ts';
import Cases from './graph-cases.svelte';
import { bareFig, endsOf, inOneRow, keysOf, longFigs, readOf, signOf, toneOf } from './graph-columns.ts';
import { backOf, curveMove, gone, grewMove, matrixOf, movedTo, pinned, STILL, veiled } from './graph-move.ts';
import { travel } from './graph-travel.ts';
import { swatchOf, valuesOf, widestOf } from './graph-rows.ts';
import { account, pension, type HeldSheet } from './graph-samples.ts';

const draw = (sheet: HeldSheet, more: { near?: string; masked?: boolean } = {}): string =>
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

describe('MA-489 1a: what a graph is drawn from', () => {
	it('know the widest range and its values, and the mark of each part inside', () => {
		expect(widestOf(grew)?.id).toBe('3y');
		expect(widestOf({ ranges: [] })).toBeUndefined();
		expect([valuesOf(grew).length, valuesOf({ ranges: [] })]).toEqual([4, []]);
		expect([swatchOf({ name: 'Cash in the account' }, 0), swatchOf({ name: 'Fund 6' }, 5)]).toEqual(['shc', 'sh1']);
	});
});

describe('MA-501 R1-b1: an account’s graph, as it was picked', () => {
	it('MA-501 R1-b1: an account has a dot a balance, a column a figure, its ranges and its reading point', () => {
		const html = draw(account());
		const text = words(html);
		for (const said of ['£10,000', '−£1,000', '▲ £1,000', 'Put in', 'Withdrawn', 'Rose', 'Now', '6M', 'All of it.'])
			expect(text).toContain(said);
		expect(count(html, 'class="gk-dot')).toBe(3);
		expect(html).toMatch(/role="slider"[^>]*tabindex="0"[^>]*aria-label="Read a recorded balance"/);
		expect(html).toContain('aria-valuetext="Tue 30 Jun 2026');
	});

	it('follows the point being read, and a figure of the band lights its part here', () => {
		const html = draw(account(), { near: 'at:2025-12-31' });
		expect(html).toContain('aria-valuenow="2"');
		expect(words(html)).toContain('▼ £400');
		expect(draw(account(), { near: 'in' })).toMatch(/class="gc in[^"]* on"/);
		// it was not pressed here
		expect(draw(account(), { near: 'in' })).not.toContain('aria-pressed="true" data-key');
	});

	it('MA-501 R2-f303: the money put in lights here by the name its label has on the page', () => {
		const html = draw(account(), { near: 'put' });
		expect(html).toMatch(/class="gc in[^"]* on"/);
		expect(html).toMatch(/<path class="in[^"]* is-lit"/);
		const plain = draw(account());
		expect(plain).not.toMatch(/class="gc in[^"]* on"|<path class="in[^"]* is-lit"/);
	});

	it('strikes a range that cannot be drawn and says why', () => {
		const html = draw(account());
		expect(html).toContain('1M: one balance in the last month');
		expect(count(html, 'aria-disabled="true"')).toBe(1);
	});

	it('opens on the range the api says', () => {
		const sheet = account();
		const html = draw({
			...sheet,
			sections: sheet.sections.map((s) => (s.kind === 'curve' ? { ...s, start: '6m' } : s))
		});
		expect(words(html)).toContain('Six months.');
		expect(html).toContain('aria-valuemax="2"');
	});

	it('splits what is there now by what is inside it, where every part is known', () => {
		expect(count(draw(account(3)), 'class="sh ')).toBe(3);
		const sheet = account(3);
		const some = sheet.sections.map((s) =>
			s.kind === 'inside' ? { ...s, rows: s.rows.map(({ share: _, ...r }, i) => (i ? { ...r, share: 0.3 } : r)) } : s
		);
		expect(count(draw({ ...sheet, sections: some }), 'class="sh ')).toBe(0);
	});
});

describe('MA-501 R1-b1: a pension’s graph, as it was picked', () => {
	it('MA-501 R1-b1: a pension says what was there, what it is more by and what is there, by range', () => {
		const html = draw(pension());
		for (const said of ['£2,000', '+£6,000', '£8,000', '4 values on record', '3M', '1Y', '3Y'])
			expect(words(html)).toContain(said);
		expect(html).toMatch(/role="slider"[^>]*tabindex="0"[^>]*aria-label="Read a value"/);
		expect(html).toContain('3M: no value on record near then');
		expect(draw(pension(), { near: 'values' })).toMatch(/class="gk-dot tiny[^"]* is-lit"/);
	});

	it('MA-501 R2-f303: what was there and what was paid in light their columns, by the names of their labels', () => {
		const file = new URL('../../../../../../backend/tests/golden/pensions/grew.json', import.meta.url);
		const wire = JSON.parse(readFileSync(fileURLToPath(file), 'utf8')) as components['schemas']['RecordSheet'];
		const sheet = sheetSeam(wire) as HeldSheet;
		const lit = (near?: string) =>
			[...draw(sheet, near ? { near } : {}).matchAll(/class="gc (\w+)[^"]* on"/g)].map(([, key]) => key);
		expect([lit('paid'), lit('base'), lit('later'), lit()]).toEqual([['in'], ['then'], [], []]);
	});

	it('is nothing where the record has no section to draw it from', () => {
		expect(words(draw({ ...pension(), sections: [] })).trim()).toBe('');
		expect(words(draw({ ...account(), sections: [] })).trim()).toBe('');
	});

	it('nothing moves in it under Reduce Motion, and its arrival is for the rest', () => {
		const css = readFileSync(fileURLToPath(new URL('../../../styles/pic-graph.css', import.meta.url)), 'utf8');
		const [still = '', moving = ''] = ['reduce', 'no-preference'].map(
			(how) => css.split(`@media (prefers-reduced-motion: ${how})`)[1]?.split('\n}\n')[0] ?? ''
		);
		expect(still).toMatch(/\.gk \* \{\s*transition: none !important/);
		const plays = css.match(/\banimation: /g) ?? [];
		expect(moving.match(/\banimation: /g)).toHaveLength(plays.length);
	});
});

describe('MA-501 R1-b1: a graph with amounts hidden', () => {
	it.each([
		['an account', account(), /10,?000|1,?000|7,?600|9,?000|50%|£5k/],
		['a pension', pension(), /8,?000|6,?000|2,?000|4,?000|5,?200|£5k/]
	])('%s says no amount or share, and draws no column', (_, sheet, amounts) => {
		for (const more of [{}, { near: 'at:2025-12-31' }, { near: 'gain' }]) {
			const html = draw(sheet, { masked: true, ...more });
			expect(told(html)).not.toMatch(amounts);
			expect(html).not.toContain('gk-cols');
			expect(told(html)).toMatch(/hidden/);
		}
	});
});
