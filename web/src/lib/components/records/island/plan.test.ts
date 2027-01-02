import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { Picture, Timeline } from '#lib/wealth/picture.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import type { Pose } from '../../through/types.ts';
import { falling, grown, hourAt, Plan } from './plan.ts';
import { taleOf } from './tale.ts';
import { balances, deposit, payouts, pension, single, TIMES } from './testing.ts';

const at = (pos: number, more: Partial<Pose> = {}): Pose => ({
	pos,
	sway: 0,
	free: 0,
	spin: 0,
	hidden: 0,
	night: false,
	lit: () => 0,
	...more
});
const planOf = (what: AssetWhat, time: Timeline = TIMES[what]()): Plan => new Plan(taleOf({ what, id: 'a', time }));

describe('MA-501: how large it is', () => {
	test('MA-501: the front of a home covers its value, so half as much again is half as large again', () => {
		const plan = planOf('house');
		const area = (pos: number): number => plan.scale(at(pos)) ** 2;
		expect(area(0) / area(2)).toBeCloseTo(0.72, 6);
		expect(area(1) / area(2)).toBeCloseTo(0.86, 6);
	});
	test('MA-501: hidden, a home is one size at every date', () => {
		const plan = planOf('house');
		expect(plan.scale(at(0, { hidden: 1 }))).toBe(plan.scale(at(2, { hidden: 1 })));
		expect(plan.line(at(2, { hidden: 1 }))).toBe(0);
		expect(plan.notched(at(2, { hidden: 1 }), 1)).toBe(false);
	});
	test('MA-501: money for a term and money for today are one size', () => {
		for (const what of ['fixed_deposit', 'cash', 'ppf'] as const) expect(planOf(what).grows).toBe(false);
		expect(planOf('mis').scale(at(0))).toBe(planOf('mis').scale(at(9)));
	});
	test('MA-501: a coin is as thick as what came, from the put-in’s top up', () => {
		const plan = planOf('fixed_deposit', deposit(8, 4));
		const levels = plan.levels(at(4));
		const sizes = deposit(8, 4).stops.map(({ size = 0 }) => size);
		const unit = (levels[0] ?? 0) - plan.heapFoot;
		levels.forEach((level, i) => {
			expect((level - plan.heapFoot) / unit).toBeCloseTo((sizes[i] ?? 0) / (sizes[0] ?? 1), 6);
		});
		expect(plan.came(at(4), 3)).toBe(1);
		expect(plan.came(at(4), 4)).toBe(0);
		expect(plan.heapTop(at(4))).toBeCloseTo(levels[4] ?? 0, 9);
		expect(plan.heapTop(at(4, { hidden: 1 }))).toBe(plan.heapTop(at(0, { hidden: 1 })));
		expect(plan.thick.every((one) => one > 0)).toBe(true);
	});
	test('MA-501: payouts and premiums only say that they came; interest with no steps has no coins', () => {
		const levels = planOf('mis', payouts(30, 5)).levels(at(5));
		const thick = levels.slice(1).map((level, i) => level - (levels[i] ?? 0));
		expect(Math.max(...thick) - Math.min(...thick)).toBeLessThan(1e-9);
		expect((levels.at(-1) ?? 9) - (levels[0] ?? 0)).toBeLessThanOrEqual(3.2 + 1e-9);
		expect(planOf('ppf').heap).toBeNull();
		expect(planOf('ppf').levels(at(0))).toEqual([]);
		expect(planOf('cash').heapTop(at(0))).toBeGreaterThan(0);
	});
	test('MA-501 R1-f304: each payout of a monthly deposit is a coin, as the api sends one', () => {
		const file = new URL('../../../../../../backend/tests/golden/pictures/payouts.json', import.meta.url);
		const { time } = (JSON.parse(readFileSync(file, 'utf8')) as { picture: Picture }).picture;
		if (!time) throw new Error('the golden has no dates');
		const plan = planOf('mis', time);
		// its own figure is the same at every date, so a coin says only that it came: one for each payout, the last day's too
		expect(plan.heap).toMatchObject({ true: false });
		expect(plan.heap?.comes).toHaveLength(60);
		const tops = time.stops.map((_, place) => plan.heapTop(at(place)));
		const rises = tops.slice(1).map((top, i) => top - (tops[i] ?? 0));
		expect(Math.min(...rises)).toBeGreaterThan(0.01);
		expect(Math.max(...rises) - Math.min(...rises)).toBeLessThan(1e-9);
		// the words point at what they name: what is paid out at the coins, what was put in at the calendar that keeps it
		const tip = (key: string, place = time.here): readonly number[] => plan.anchor(key, at(place))?.tip ?? [];
		const coins = plan.heapAt[0];
		expect(tip('paid')[0]).toBeGreaterThan(coins);
		expect(tip('paid')[1]).toBeLessThan(plan.heapTop(at(time.here)));
		expect(tip('next')[1]).toBeGreaterThan(plan.heapTop(at(time.here)));
		expect(tip('next')[1]).toBeLessThan(plan.heapTop(at(time.here + 1)));
		for (const key of ['put', 'back']) expect(tip(key, 0)[0], key).toBeLessThan(coins);
		expect(tip('put', 0)).not.toEqual(tip('paid', 1));
		// the made-up one has the shape of the golden, so what the other tests draw is what the api sends
		const shapeOf = ({ shows, stops }: Timeline) => ({
			shows,
			marks: [...new Set(stops.map(({ mark }) => mark))],
			pairs: [...new Set(stops.flatMap(({ pairs = [] }) => pairs.map(({ key, tone }) => `${key} ${String(tone)}`)))],
			lights: [...new Set(stops.flatMap(({ lights = [] }) => lights))].filter((key) => !key.startsWith('year:')).sort(),
			sizes: [...new Set(stops.map(({ size, line }) => `${String(size)} ${String(line)}`))]
		});
		expect(shapeOf(TIMES.mis())).toEqual(shapeOf(time));
	});
	test('MA-501: a What if that goes higher is held by the camera, and goes again with it', () => {
		const plan = planOf('house');
		const was = plan.bounds.top;
		plan.try({ size: 1.3 });
		expect(plan.bounds.top).toBeGreaterThan(was);
		plan.try(null);
		expect(plan.bounds.top).toBe(was);
	});
	test('MA-501: a notch of the pole is never over the wood it is cut in', () => {
		const plan = planOf('house');
		const seen = (pos: number): number => plan.notches.filter((notch) => plan.notched(at(pos), notch)).length;
		expect([seen(0), seen(1), seen(2)]).toEqual([1, 2, 3]);
	});
	test('MA-501: one day’s figure has no pole, unless something is owed on it', () => {
		expect(planOf('house', single('bought')).pole).toBeNull();
		const owed = { ...single('bought'), stops: single('bought').stops.map((stop) => ({ ...stop, line: 0.4 })) };
		expect(planOf('house', owed).pole).not.toBeNull();
		expect(planOf('sipp', single('value')).pole).toBeNull();
	});
});

describe('MA-501: its picture', () => {
	const looks = (plan: Plan, pose: Pose) => plan.copies(pose).map(({ what, look, role }) => ({ what, role, ...look }));
	test('MA-501: a home with something owed is two copies that meet at the line', () => {
		const plan = planOf('house');
		const [under, over] = plan.copies(at(2));
		expect(under).toMatchObject({ role: 'owed', from: null });
		expect(over).toMatchObject({ role: 'own', to: null });
		expect(under?.to).toBe(over?.from);
		expect((under?.to ?? 0) / plan.high(at(2))).toBeCloseTo(0.58, 9);
		expect(plan.copies(at(0))).toHaveLength(1);
		expect(
			planOf('workplace_pension')
				.copies(at(2))
				.map(({ role }) => role)
		).toEqual(['in', 'grew']);
	});
	test('MA-501: a home being built is finished from the ground up, as the home it will be', () => {
		const plan = planOf('building');
		expect(plan.copies(at(2)).every(({ what }) => what === 'building')).toBe(true);
		const [home, site] = plan.copies(at(2.7));
		expect([home?.what, home?.from, site?.what, site?.to]).toEqual(['flat', null, 'building', null]);
		expect(home?.to).toBe(site?.from);
		expect(plan.copies(at(3)).map(({ what }) => what)).toEqual(['flat']);
		const villa = new Plan(taleOf({ what: 'building', form: 'villa', id: 'a', time: TIMES.building() }));
		expect(villa.copies(at(3))[0]?.what).toBe('villa');
	});
	test('MA-501: a holding shows what it gained; not where that is not on record', () => {
		expect(looks(planOf('mutual_fund', balances('value', 4)), at(3))[0]?.up).toBeCloseTo(0.22, 1);
		expect(looks(planOf('share', single('price')), at(0))[0]).not.toHaveProperty('up');
		const even = { ...single('price'), stops: single('price').stops.map((stop) => ({ ...stop, line: 1 })) };
		expect(looks(planOf('share', even), at(0))[0]?.up).toBe(0);
	});
	test('MA-501: a term fills its ring and opens on its day, each in its own way', () => {
		const safe = planOf('fixed_deposit');
		expect(looks(safe, at(4))[0]).toMatchObject({ full: 0.5 });
		expect(looks(safe, at(8))[0]).toMatchObject({ full: 1, t: 0 });
		expect(looks(planOf('ppf'), at(6))[0]).toMatchObject({ lock: false });
		expect(looks(planOf('mis'), at(13))[0]).not.toHaveProperty('t');
		expect(looks(planOf('sipp', pension(3)), at(3))[0]).toMatchObject({ lock: false });
		expect(looks(planOf('life_policy', single('opened')), at(0, { come: 0.5 }))[0]).toMatchObject({ t: 0.5 });
	});
	test('MA-501: with one date the thing arrives', () => {
		for (const what of ['cash', 'house', 'share', 'building', 'sipp'] as const)
			expect(looks(planOf(what, single()), at(0, { come: 0.25 }))[0]).toMatchObject({ t: 0.25 });
		expect(looks(planOf('cash'), at(0))[0]).not.toHaveProperty('t');
	});
});

describe('MA-501: where the words point', () => {
	test('MA-501: each part of a home is on its side of the line, on the pole', () => {
		const plan = planOf('house');
		const [owed, own] = [plan.anchor('owed', at(2)), plan.anchor('own', at(2))];
		expect(owed?.tip[1]).toBeLessThan(plan.line(at(2)) * plan.high(at(2)) + 0.1);
		expect(own?.tip[1]).toBeGreaterThan(plan.line(at(2)) * plan.high(at(2)) + 0.1);
		expect(plan.anchor('value', at(2))?.r).toBeGreaterThan(1.8);
		expect(plan.anchor('owed', at(0))).toBeNull();
		expect(plan.anchor('own', at(0))).not.toBeNull();
		expect(plan.anchor('end', at(0))).toBeNull();
		expect(plan.anchor('unheard', at(0))).toBeNull();
		expect(plan.anchor('due', at(0))).toBeNull();
	});
	test('MA-501: near to a part that is read on the pole, the whole pole is in sight beside the thing', () => {
		for (const [what, keys] of [
			['house', ['value', 'owed', 'own']],
			['workplace_pension', ['value', 'in']]
		] as const) {
			const plan = planOf(what);
			for (const key of keys) {
				const near = plan.anchor(key, at(2));
				const [x = NaN, r = NaN] = [near?.at[0], near?.r];
				expect(x + r, `${what} ${key}`).toBeGreaterThan(plan.pole?.[0] ?? NaN);
				expect(x - r, `${what} ${key}`).toBeLessThan(0);
			}
		}
	});
	test('MA-501: a coin is found by the day it came, and the heap by what was put in and what came', () => {
		const plan = planOf('fixed_deposit');
		const y = (key: string, pos = 4): number => plan.anchor(key, at(pos))?.at[1] ?? NaN;
		expect(y('step:2')).toBeGreaterThan(y('step:1'));
		expect(y('in')).toBeLessThan(y('interest'));
		expect(y('due')).toBeGreaterThan(y('interest'));
		expect(plan.anchor('due', at(8))).toBeNull();
		expect(y('end')).toBeGreaterThan(0);
		expect(plan.anchor('days', at(4))?.tip[0]).toBeLessThan(plan.anchor('in', at(4))?.tip[0] ?? 0);
	});
	test('MA-501: what was put in and what came of it are on the thing itself where it has no pole', () => {
		const plan = planOf('mutual_fund');
		expect(plan.anchor('gain', at(11))?.at[1]).toBeGreaterThan(plan.anchor('put', at(11))?.at[1] ?? 9);
		expect(planOf('cash').anchor('value', at(0))).not.toBeNull();
		expect(planOf('cash').anchor('gain', at(0))).toBeNull();
	});
});

describe('MA-501: what moves of itself', () => {
	test('MA-501: a coin waits, falls and lies', () => {
		expect(falling(0)).toEqual({ seen: false, over: 2.1 });
		expect(falling(0.5).over).toBeLessThan(2.1);
		expect(falling(1)).toEqual({ seen: true, over: 0 });
	});
	test('MA-501: what grows is young on the first day and full grown today', () => {
		expect([grown(0, 0.4), grown(1, 0.4)]).toEqual([0.4, 1]);
	});
	test('MA-501: the sun is low on the first day, high today, and sets on the last of a term', () => {
		const tale = planOf('fixed_deposit').tale;
		expect([hourAt(tale, 0), hourAt(tale, 4), hourAt(tale, 8)]).toEqual([-0.3, 0.12, 0.92]);
		expect(hourAt(planOf('sipp').tale, 9)).toBeCloseTo(0.3, 9);
		expect(hourAt(planOf('cash').tale, 0)).toBe(0.12);
		expect(hourAt(taleOf({ what: 'mis', id: 'a', time: payouts(3, 0) }), 0)).toBe(0.12);
	});
});
