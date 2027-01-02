import { describe, expect, test } from 'vitest';
import type { Timeline } from '#lib/wealth/picture.ts';
import type { Pose } from '../../through/types.ts';
import { Lamps, nameOf, roleOf } from './keys.ts';
import { pavingOf } from './path.ts';
import { grownBy, signsOf, TALL } from './signs.ts';
import { between, Lengths, shows, taleOf } from './tale.ts';
import { balances, deposit, payouts, pension, single, TIMES } from './testing.ts';

const poseAt = (pos: number, more: Partial<Pose> = {}): Pose => ({
	pos,
	sway: 0,
	free: 0,
	spin: 0,
	hidden: 0,
	night: false,
	lit: () => 0,
	...more
});
const house = (time: Timeline = TIMES.house()) => taleOf({ what: 'house', id: 'a', time });
const DEGREE = Math.PI / 180;

describe('MA-501: the dates on the rim', () => {
	test('MA-501: are never further apart than 50 degrees, nor nearer than 14', () => {
		expect(house().step).toBeCloseTo(50 * DEGREE, 6);
		const many = taleOf({ what: 'mutual_fund', id: 'a', time: balances('value', 60) });
		expect(many.step).toBeCloseTo(14 * DEGREE, 6);
		expect(shows(many, 59, 59)).toBe(true);
		expect(shows(many, 30, 59)).toBe(false);
		expect(shows(house(), 0, 2)).toBe(true);
	});
	test('MA-501: one date alone has nothing to turn and no path', () => {
		const tale = taleOf({ what: 'cash', id: 'a', where: 'IN', time: single() });
		expect(tale).toMatchObject({ last: 0, now: 0, country: 'IN', family: 'money', gate: null, flows: [] });
		expect(pavingOf(tale)).toEqual([]);
		expect(tale.signs[0]?.tall).toBe(TALL.flag);
	});
	test('MA-501: a record with no date at all is still a tale', () => {
		const tale = taleOf({ what: 'cash', id: 'a', time: { shows: 'plain', here: 0, today: 1, stops: [] } });
		expect(tale).toMatchObject({ last: 0, now: 0 });
		expect(new Lengths(tale).size(poseAt(0))).toBe(0);
	});
	test('MA-501: payments before the first date have room before it, and money out is its own stone', () => {
		const tale = taleOf({ what: 'investment_account', id: 'a', time: balances('balance', 7, 24) });
		expect(tale.lead).toBe(1.1);
		expect(tale.flows[0]?.from).toBeLessThan(0);
		expect(tale.flows.filter(({ out }) => out)).toHaveLength(1);
		expect(tale.flows.at(-1)?.to).toBe(tale.now);
		expect(pavingOf(tale).filter(({ col }) => col === 'out')).toHaveLength(2);
	});
	test('MA-501: payments nearer than a stone is wide are one stone, but not with money out', () => {
		const time = balances('balance', 3);
		const flow = (at: number, way: 'in' | 'out') => ({ day: '2024-03-01', at, way });
		const flows = [flow(0.5, 'in'), flow(0.501, 'in'), flow(0.502, 'out'), flow(0.999, 'in')];
		const tale = taleOf({ what: 'investment_account', id: 'a', time: { ...time, flows } });
		expect(tale.lead).toBe(0);
		expect(tale.flows.map(({ out }) => out)).toEqual([false, true, false]);
	});
	test('MA-501: the path is paved up to today and pegs after it', () => {
		const tale = taleOf({ what: 'fixed_deposit', id: 'a', time: deposit(8, 4) });
		const slabs = pavingOf(tale);
		expect(Math.max(...slabs.filter(({ col }) => col !== 'peg').map(({ to }) => to))).toBeLessThanOrEqual(4.5);
		const pegs = slabs.filter(({ col }) => col === 'peg');
		expect(pegs.length).toBeGreaterThan(3);
		expect(Math.min(...pegs.map(({ from }) => from))).toBeGreaterThan(4);
	});
});

describe('MA-501: what stands at a date', () => {
	const shapes = (time: Timeline) => signsOf(time).map(({ shape }) => shape);
	test('MA-501: a home has the sign of the day it was bought, then a rod for each value', () => {
		expect(shapes(TIMES.house())).toEqual(['sign', 'stake', 'stake']);
		expect(shapes(TIMES.building())).toEqual(['sign', 'stake', 'stake', 'gate']);
	});
	test('MA-501: a deposit has a flag, a stone for each quarter and a gate, pale where still to come', () => {
		const signs = signsOf(deposit(4, 2));
		expect(signs.map(({ shape }) => shape)).toEqual(['flag', 'mile', 'mile', 'mile', 'gate']);
		expect(signs.map(({ ahead }) => ahead)).toEqual([false, false, false, true, true]);
		// the lamp stands beside today's
		expect(signs[2]?.tall).toBeGreaterThan(signs[1]?.tall ?? 9);
	});
	test('MA-501: a year of payments is a board, with a stud for each', () => {
		const board = signsOf(balances('balance', 7, 24)).find(({ shape }) => shape === 'board');
		expect(board?.count).toBeGreaterThan(0);
		expect(signsOf(balances('balance', 7, 90)).every(({ count }) => count <= 18)).toBe(true);
	});
	test('MA-501: more than 24 dates keep a stone each, and only the first of a year stands up', () => {
		const signs = signsOf(balances('value', 60));
		expect(signs).toHaveLength(60);
		const tall = signs.filter(({ shape }) => shape !== 'stud');
		expect(tall.length).toBeGreaterThan(5);
		expect(tall.length).toBeLessThan(14);
		expect(grownBy(60, 0)).toBeLessThan(grownBy(12, 0));
		expect(grownBy(12, 0)).toBeLessThan(grownBy(3, 0));
		expect(grownBy(60, 1)).toBeCloseTo(1.22, 9);
	});
	test('MA-501: a figure still to come is a peg, and many balances are stones', () => {
		const time = balances('value', 3);
		const later = { ...time, here: 1, stops: time.stops.map((s, i) => (i === 2 ? { ...s, done: false } : s)) };
		expect(shapes(later)).toEqual(['stake', 'stake', 'peg']);
		expect(
			shapes(balances('balance', 12))
				.slice(1)
				.every((shape) => shape === 'stud')
		).toBe(true);
	});
});

describe('MA-501: a length at a place', () => {
	test('MA-501: is the record’s own at a date and passes from one to the next', () => {
		const lengths = new Lengths(house());
		expect(lengths.size(poseAt(0))).toBe(0.72);
		expect(lengths.size(poseAt(0.5))).toBeCloseTo(0.79, 9);
		expect(lengths.size(poseAt(9))).toBe(1);
		expect(between([1, 2], -3)).toBe(1);
		expect(between([], 0)).toBe(0);
	});
	test('MA-501: a line that one date has is only there as the dial comes to it', () => {
		const lengths = new Lengths(house());
		expect(lengths.line(poseAt(0))).toBe(0);
		expect(lengths.line(poseAt(1.3))).toBe(0);
		expect(lengths.line(poseAt(2))).toBe(0.58);
		const first = house({ ...TIMES.house(), stops: TIMES.house().stops.map((s, i) => (i ? s : { ...s, line: 0.9 })) });
		expect(new Lengths(first).line(poseAt(0.2))).toBeLessThan(0.9);
		expect(new Lengths(first).line(poseAt(0.8))).toBe(0);
	});
	test('MA-501: hidden, every size is one size, with no line and no gain', () => {
		const lengths = new Lengths(house());
		const hidden = poseAt(0, { hidden: 1 });
		expect(lengths.size(hidden)).toBe(1);
		expect(lengths.line(poseAt(2, { hidden: 1 }))).toBe(0);
		const fund = new Lengths(taleOf({ what: 'mutual_fund', id: 'a', time: balances('value', 4) }));
		expect(fund.gain(poseAt(3))).toBeCloseTo(0.22, 6);
		expect(fund.gain(poseAt(3, { hidden: 1 }))).toBeNull();
	});
	test('MA-501: someone who may not see amounts is sent no size, and every date is as large', () => {
		const stops = TIMES.house().stops.map(({ size: _s, line: _l, ...stop }) => stop);
		const lengths = new Lengths(house({ ...TIMES.house(), stops }));
		expect([0, 1, 2].map((pos) => lengths.size(poseAt(pos)))).toEqual([1, 1, 1]);
		expect(lengths.lined).toBe(false);
		expect(lengths.gain(poseAt(2))).toBeNull();
	});
	test('MA-501: a try takes its place, and the next goes on from where it had got to', () => {
		const lengths = new Lengths(house());
		lengths.try({ size: 1.2, line: 0.2 });
		expect(lengths.tallest).toBe(1.2);
		expect(lengths.size(poseAt(2, { told: 0 }))).toBe(1);
		expect(lengths.size(poseAt(2, { told: 0.5 }))).toBeCloseTo(1.1, 9);
		lengths.try({ size: 1.3, line: 0.1 });
		expect(lengths.size(poseAt(2, { told: 0 }))).toBeGreaterThan(1);
		expect(lengths.size(poseAt(2))).toBe(1.3);
		expect(lengths.line(poseAt(2))).toBe(0.1);
		expect(lengths.gain(poseAt(0))).toBe(0.9);
		lengths.try(null);
		expect(lengths.size(poseAt(2, { told: 0 }))).toBe(1.3);
		expect(lengths.size(poseAt(2))).toBe(1);
	});
	test('MA-501: a rate that is tried moves every quarter but what was put in', () => {
		const lengths = new Lengths(taleOf({ what: 'fixed_deposit', id: 'a', time: deposit(2, 1) }));
		const was = lengths.step(poseAt(1), 0);
		lengths.try({ steps: [0.98, 1.1] });
		expect(lengths.step(poseAt(1), 0)).toBe(was);
		expect(lengths.step(poseAt(1), 2)).toBe(1.1);
		lengths.try({ steps: [0.9, 1, 1.2] });
		expect(lengths.step(poseAt(1), 2)).toBe(1.2);
		expect(lengths.step(poseAt(1), 9)).toBe(0);
	});
	test('MA-501: a term says how much of it is gone, a home how old it is, and a gate opens on its day', () => {
		const tale = taleOf({ what: 'mis', id: 'a', time: payouts(13, 5) });
		const lengths = new Lengths(tale);
		expect(lengths.gone(poseAt(5))).toBeCloseTo(5 / 13, 9);
		expect(lengths.open(poseAt(12))).toBe(0);
		expect(lengths.open(poseAt(13))).toBe(1);
		const old = new Lengths(house());
		expect(old.gone(poseAt(1))).toBeUndefined();
		expect([0, 1, 2].map((pos) => old.age(poseAt(pos)))).toEqual([0, 0.5, 1]);
		expect(old.open(poseAt(2))).toBe(0);
		const ended = new Lengths(taleOf({ what: 'mis', id: 'a', time: single('end') }));
		expect([ended.open(poseAt(0)), ended.age(poseAt(0))]).toEqual([1, 1]);
		const ahead = { ...single('end'), stops: single('end').stops.map(({ done: _, ...stop }) => stop) };
		expect(new Lengths(taleOf({ what: 'mis', id: 'a', time: ahead })).open(poseAt(0))).toBe(0);
	});
});

describe('MA-501: the parts and their names', () => {
	test('MA-501: a key of the api’s is one part, whatever that drawing calls it', () => {
		const of = (key: string) => roleOf(key, house());
		expect(['owed', 'drawn', 'loan'].map(of)).toEqual(['owed', 'owed', 'owed']);
		expect(of('owner:someone')).toBe('own');
		expect(of('unheard')).toBeNull();
	});
	test('MA-501 R1-f304: what is paid out is what came of it, and never what was put in', () => {
		const mis = taleOf({ what: 'mis', id: 'a', time: payouts(12, 5) });
		const of = (key: string) => roleOf(key, mis);
		expect(['put', 'in', 'paid', 'month', 'next', 'come', 'back'].map(of)).toEqual([
			'in',
			'in',
			'grew',
			'grew',
			'due',
			'due',
			'gate'
		]);
		// what was paid for a share is still what was put in
		expect(roleOf('paid', taleOf({ what: 'share', id: 'a', time: balances('payment', 3) }))).toBe('in');
		expect([nameOf('grew', mis), nameOf('gate', mis), nameOf('due', mis)]).toEqual(['paid', 'back', 'next']);
	});
	test('MA-501: a part answers in the name the record itself uses', () => {
		expect(nameOf('in', taleOf({ what: 'sipp', id: 'a', time: pension(3) }))).toBe('put');
		expect(nameOf('owed', house())).toBe('owed');
		expect(nameOf('due', house())).toBe('due');
		// what keeps money for a term is its last day, or what was put in where the record says no more
		expect(nameOf('gate', taleOf({ what: 'ppf', id: 'a', time: TIMES.ppf() }))).toBe('end');
		expect(nameOf('gate', taleOf({ what: 'fixed_deposit', id: 'a', time: deposit(4, 2) }))).toBe('in');
	});
	test('MA-501 R1-f304: a calendar is lit by what was put in and its payouts are not, a safe beside its heap is not', () => {
		const dims = (time: Timeline, what: 'mis' | 'fixed_deposit', key: string): number[] => {
			const lamps = new Lamps(taleOf({ what, id: 'a', time }));
			lamps.set(poseAt(1, { lit: (one) => (one === key ? 1 : -1) }));
			return [lamps.dim('gate'), lamps.dim('grew')];
		};
		expect(dims(payouts(4, 1), 'mis', 'in')).toEqual([0, 1]);
		expect(dims(payouts(4, 1), 'mis', 'paid')).toEqual([1, 0]);
		expect(dims(deposit(4, 2), 'fixed_deposit', 'in')).toEqual([1, 1]);
		const lamps = new Lamps(taleOf({ what: 'sipp', id: 'a', time: pension(3) }));
		lamps.set(poseAt(1, { lit: (key) => (key === 'access' ? 1 : -1) }));
		expect(lamps.dim('grew')).toBe(0);
	});
	test('MA-501: what is asked for stays and the rest steps back; an unknown key dims nothing', () => {
		const lamps = new Lamps(house());
		expect(lamps.dim('own')).toBe(0);
		const lit = (one: string) => (key: string) => (key === one ? 1 : -1);
		lamps.set(poseAt(2, { lit: lit('owed') }));
		expect(lamps.dim('owed')).toBe(0);
		expect(lamps.dim('own')).toBe(1);
		expect(lamps.dim('rest')).toBeCloseTo(0.6, 9);
		lamps.set(poseAt(2, { lit: lit('value') }));
		expect(['owed', 'own', 'whole'].map((role) => lamps.dim(role as 'own'))).toEqual([0, 0, 0]);
		lamps.set(poseAt(2, { lit: lit('unheard') }));
		expect(lamps.dim('own')).toBe(0);
		lamps.set(poseAt(2, { lit: lit('value:1') }));
		expect(lamps.dim('grew', 'value:1')).toBe(0);
		expect(lamps.dim('grew', 'value:2')).toBe(1);
	});
});
