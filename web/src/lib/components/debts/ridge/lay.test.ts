// MA-496: the range is a true chart. Its height at a month is what is left then, all sheets together, from zero.
import { describe, expect, it } from 'vitest';
import { indexOf, layOut, lengthAt, ownOf, roundTimes, stackOf } from './lay.ts';
import { household, straight, TODAY } from './made.ts';
import { SAMPLES } from '../samples/samples.ts';

const SIZES = [
	{ width: 320, height: 420 },
	{ width: 390, height: 520 },
	{ width: 1116, height: 632, pad: { top: 170, right: 350, bottom: 106, left: 0 } }
];

describe('MA-496: where the paper range stands', () => {
	it.each(SIZES)(
		'MA-496: at $width wide its height is what is left, every month, from zero and on one scale',
		(size) => {
			const o = household(1, size);
			const lay = layOut(o);
			expect(lay.y(0)).toBe(lay.ground);
			o.t.forEach((_, i) => {
				const left = o.sheets.reduce((a, s) => a + (s.v[i] ?? 0), 0);
				const top = Math.max(0, ...lay.sheets.map((s) => s.over[i] ?? 0));
				expect(top).toBeCloseTo(left, 9);
				expect(lay.ground - lay.y(top)).toBeCloseTo(left * lay.k, 6);
			});
			const most = Math.max(...o.t.map((_, i) => o.sheets.reduce((a, s) => a + (s.v[i] ?? 0), 0)));
			expect(lay.ground - lay.y(most)).toBeCloseTo(lay.tall, 6);
		}
	);

	it('MA-496: it says what the page says: the mortgage is the same share of the paper as of the money', () => {
		// the made-up household's own figures: 223,080 of 319,303
		const lay = layOut(household());
		const whole = Math.max(...lay.sheets.map((s) => s.over[0] ?? 0));
		const mortgage = lay.sheets.find((s) => s.id === 'mortgage');
		expect((mortgage?.v[0] ?? 0) / whole).toBeCloseTo(223_080 / 319_303, 3);
		expect(lay.sheets).toHaveLength(SAMPLES.debts.drawn.debts.filter((d) => d.lefts?.length).length);
	});

	it('MA-496: months run left to right and end at the shore, evenly or with the near years drawn wider', () => {
		const plain = layOut(straight());
		expect(plain.x(TODAY)).toBe(plain.left);
		expect(plain.x(TODAY + 40)).toBe(plain.shore);
		expect(plain.x(TODAY + 20)).toBeCloseTo((plain.left + plain.shore) / 2, 9);
		expect(plain.x(TODAY - 9)).toBe(plain.left);
		const near = layOut(straight({ near: { t: TODAY + 10, share: 0.6 } }));
		expect(near.x(TODAY + 10)).toBeCloseTo(near.left + (near.shore - near.left) * 0.6, 9);
		const xs = near.t.map((m) => near.x(m));
		expect(xs.every((x, i) => !i || x > (xs[i - 1] ?? 0))).toBe(true);
		// a bend outside the months is no bend
		expect(layOut(straight({ near: { t: TODAY + 90, share: 0.6 } })).near).toBeUndefined();
	});

	it('MA-496: a sheet ends where its mark says, or at its first empty month; one that is never cleared has no end', () => {
		const o = straight({ marks: [] });
		expect(layOut(o).sheets.map((s) => s.end)).toEqual([TODAY + 40, TODAY + 40, TODAY + 20]);
		const [first, ...rest] = o.sheets;
		if (!first) throw new Error('no sheet');
		const stays = { ...o, sheets: [{ ...first, v: first.v.map(() => 0.5) }, ...rest] };
		expect(layOut(stays).sheets[0]?.end).toBeNull();
		const mark = { id: 'car', t: TODAY + 18, kind: 'end' as const, say: '' };
		expect(layOut({ ...o, marks: [mark] }).sheets[2]?.end).toBe(TODAY + 18);
	});

	it('MA-496: hidden, every sheet is as thick as the next and level, no plan is drawn, and only the months are true', () => {
		const ghost = { t: [TODAY, TODAY + 40], v: [2, 0], say: '' };
		const lay = layOut(straight({ hidden: true, ghost }));
		expect(lay.ghost).toBeUndefined();
		for (const s of lay.sheets) expect(new Set(s.v.filter((q) => q > 0))).toEqual(new Set([1 / 3]));
		expect(lay.sheets.map((s) => s.last)).toEqual([40, 40, 20]);
		// three times as much in every loan draws the very same picture
		const more = straight({ hidden: true });
		const tripled = { ...more, sheets: more.sheets.map((s, j) => ({ ...s, v: s.v.map((q) => q * (3 + j)) })) };
		expect(layOut(tripled).sheets).toEqual(layOut(more).sheets);
	});

	it('MA-496: a plan higher than the range sets the scale, and nothing goes over the roof', () => {
		const ghost = { t: [TODAY, TODAY + 20, TODAY + 40], v: [1, 2.5, 0], say: '' };
		for (const roof of [undefined, 0.2]) {
			const lay = layOut(straight({ ghost, roof }));
			expect(lay.ground - lay.y(2.5)).toBeCloseTo(lay.tall, 6);
			expect(lay.y(2.5)).toBeGreaterThan(520 * (roof ?? 0.42) - 1);
		}
	});

	it('MA-496: nothing owed, one month and no size at all still give numbers', () => {
		for (const o of [
			straight({ sheets: [] }),
			straight({ t: [TODAY], sheets: [{ id: 'a', tone: 'c1', nth: 0, v: [1] }] }),
			straight({ t: [], sheets: [] }),
			straight({ width: 0, height: 0 })
		]) {
			const lay = layOut(o);
			const all = [lay.k, lay.tall, lay.x(TODAY), lay.y(0.4), lay.sunX, ...lay.sheets.flatMap((s) => [s.flat, s.last])];
			expect(all.every(Number.isFinite)).toBe(true);
		}
	});

	it('MA-496: as its own mountain a sheet is a round number of times taller, never more than fits', () => {
		const lay = layOut(household());
		for (const s of lay.sheets) {
			const own = ownOf(lay, s);
			expect(Math.max(...s.v) * own.k).toBeLessThanOrEqual(lay.tall + 1e-6);
			expect(own.times).toBeGreaterThanOrEqual(1);
			expect(own.x(own.end)).toBeCloseTo(lay.shore, 6);
			// and laid back it lies where it lay
			expect(own.px * own.x(lay.first) + own.qx).toBeCloseTo(lay.x(lay.first), 6);
			expect(own.px * own.x(own.end) + own.qx).toBeCloseTo(lay.x(own.end), 6);
		}
		expect([0.4, 1, 8.46, 47.9, 238].map(roundTimes)).toEqual([1, 1, 8.4, 47, 230]);
	});

	it('MA-496: a loan that never ends can be lifted too, and runs to the last month there is', () => {
		const [first, ...rest] = straight().sheets;
		if (!first) throw new Error('no sheet');
		const lay = layOut(
			straight({ sheets: [{ ...first, v: first.v.map(() => 0.5) }, ...rest], marks: [], walker: false })
		);
		const [forever] = lay.sheets;
		if (!forever) throw new Error('no sheet');
		expect(lay.man).toBe(0);
		expect(ownOf(lay, forever).end).toBe(lay.final);
	});

	it('MA-496: with 27 loans each still has its place, and folded flat each is still seen', () => {
		const lay = layOut(household(3));
		expect(lay.sheets).toHaveLength(27);
		expect(new Set(lay.sheets.map((s) => s.id)).size).toBe(27);
		for (const s of lay.sheets) {
			expect(s.flat).toBeGreaterThan(0);
			expect(s.flat).toBeLessThanOrEqual(0.6);
			expect((s.v[0] ?? 0) * lay.k * s.flat).toBeLessThanOrEqual(3.5);
		}
	});

	it('MA-496: between two months it goes straight', () => {
		const t = [TODAY, TODAY + 2, TODAY + 6];
		expect(indexOf(t, TODAY + 3)).toBe(1.25);
		expect(indexOf(t, TODAY - 4)).toBe(0);
		expect(indexOf(t, TODAY + 60)).toBe(2);
		expect(lengthAt(t, [1, 0.5, 0.1], TODAY + 3)).toBeCloseTo(0.4, 9);
	});

	it('MA-496: loans that end in one month share a pole, one flag to a colour and four at most', () => {
		const at = (id: string, tone: 'c1' | 'c2' | 'c3' | 'c4' | 'c5', t = 5) =>
			({ id, t, kind: 'end', tone, say: id }) as const;
		const up = stackOf(
			[at('a', 'c1'), at('b', 'c2'), at('c', 'c1'), at('d', 'c3'), at('e', 'c4'), at('f', 'c5'), at('g', 'c1', 6)],
			() => 0
		);
		expect(up).toEqual([0, 1, null, 2, 3, null, 0]);
		expect(stackOf([{ id: 'n', t: 5, kind: 'notch', say: '' }], () => 0)).toEqual([0]);
	});
});
