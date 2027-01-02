import { describe, expect, it, vi } from 'vitest';
import type { AssetWhat } from '#lib/wealth/what.ts';
import type { IsleKind, WorldStone, WorldThing } from '../types.ts';
import { depth, face, HALF, under } from './ground.ts';
import { measured } from './front.ts';
import { byYear, COVER, layout, type Stood, veiled } from './layout.ts';
import { chain, hang, lieAt, lying, sorted } from './stones.ts';
import { drawn } from './pen.ts';
import { pictureOf } from './picture.ts';

const KINDS: readonly IsleKind[] = ['property', 'pensions', 'investments', 'deposits', 'cash'];
/** Made-up things, the largest first, each a little smaller than the one before. */
const some = (n: number, more: (i: number) => Partial<WorldThing> = () => ({})): WorldThing[] =>
	Array.from({ length: n }, (_, i) => ({
		id: `t${String(i)}`,
		part: 1 / (1 + i * 0.4),
		pays: `${String(2027 + (i % 9))}-04-09`,
		...more(i)
	}));

/** Of every island, types whose pictures have quite different shapes. */
const WHATS: Record<IsleKind, readonly AssetWhat[]> = {
	property: ['house', 'flat', 'villa', 'plot', 'building'],
	pensions: ['workplace_pension', 'sipp', 'nps'],
	investments: ['share', 'mutual_fund', 'oeic', 'etf', 'commodity', 'investment_account'],
	deposits: ['fixed_deposit', 'fixed_saver', 'mis', 'kvp', 'ppf', 'life_policy', 'ulip', 'rent_deposit'],
	cash: ['savings_account', 'cash']
};
/** A mixed lot of a kind, in two countries. */
const lot = (kind: IsleKind, n: number, more: (i: number) => Partial<WorldThing> = () => ({})): WorldThing[] =>
	some(n, (i) => ({
		what: WHATS[kind][i % WHATS[kind].length] ?? 'house',
		where: i % 2 ? 'IN' : 'GB',
		...more(i)
	}));
/** What of the island it covers as it is really drawn, with all that is over it, and not what was planned for it. The thin
 * rods of a crane are counted in whole squares, so it is right to within a thirtieth. */
const covers = (t: Stood): number => measured([pictureOf(t, false)]).area * t.s * t.s;

describe('what stands on a drawn island', () => {
	it.each(KINDS)('MA-503: on %s a thing covers what its part of the largest is, whatever its picture', (kind) => {
		for (const n of [2, 5, 7, 12, 30]) {
			const { all } = layout(kind, lot(kind, n), false);
			const first = all[0];
			if (!first) throw new Error('nothing stands');
			for (const t of all) expect(Math.abs(covers(t) / covers(first) / t.thing.part - 1)).toBeLessThan(0.04);
		}
	});

	it('MA-503 R1-f401: one that fell covers as much as an equal one that rose, its frame over it and not out of it', () => {
		for (const what of WHATS.investments)
			for (const part of [1, 0.01]) {
				const ways = [{ up: 0.3 }, {}, { down: 0.1 }, { down: 0.3 }, { down: 1 }];
				const { all } = layout('investments', [{ id: 'big', part: 1 }, ...ways.map((way, i) => ({ id: String(i), what, part, ...way }))], false); // prettier-ignore
				const [rose, still, ...fell] = ways.map((_, i) => all.find((t) => t.thing.id === String(i)));
				if (!rose || !still) throw new Error('nothing stands');
				expect(rose.small, 'whole and cut down').toBe(part < 1);
				expect(covers(still) / covers(rose)).toBeCloseTo(1, 2);
				for (const t of fell) {
					if (!t) throw new Error('nothing stands');
					// what is over it are the thin bars of a frame, and the mast it has no more
					expect(covers(t) / covers(rose)).toBeGreaterThan(0.985);
					expect(covers(t) / covers(rose)).toBeLessThan(1.25);
					expect([t.s, t.w]).toEqual([rose.s, rose.w]);
				}
			}
	});

	it('MA-503 R1-f402: one that pays within the month covers as much as an equal one, its flag over it', () => {
		const pays = ['2026-12-10', '2027-04-09'];
		for (const what of WHATS.deposits)
			for (const part of [1, 0.05]) {
				const things = pays.map((day) => ({ id: day, what, part, pays: day }));
				const { all } = layout('deposits', [...things, { id: 'big', part: 1 }], false, '2026-12-02');
				const [near, far] = pays.map((day) => all.find((t) => t.thing.id === day));
				if (!near || !far) throw new Error('nothing stands');
				expect([near.look.soon, far.look.soon, near.small]).toEqual([true, false, part < 1]);
				expect(covers(near) / covers(far)).toBeGreaterThan(0.995);
				expect(covers(near) / covers(far)).toBeLessThan(1.08);
			}
	});

	it('MA-503 R1-f401: a frame and a flag count in how high a thing is, so what is said over it meets its top', () => {
		const share = (down: number) => layout('investments', [{ id: 'a', part: 1, down }], false).all[0];
		const [whole, half, all] = [share(0), share(0.5), share(1)];
		if (!whole || !half || !all) throw new Error('nothing stands');
		expect((all.h - whole.h) / (half.h - whole.h)).toBeGreaterThan(1.9);
		expect(all.h / whole.h).toBeGreaterThan(1.7);
		const top = Math.max(...layout('investments', [{ id: 'a', part: 1, down: 1 }], false).all.map((t) => t.h - t.y));
		expect(layout('investments', [{ id: 'a', part: 1, down: 1 }], false).top).toBe(top);
		const deposit = (today: string) =>
			layout('deposits', [{ id: 'a', what: 'kvp', part: 1, pays: '2026-12-20' }], false, today).all[0];
		const [flown, plain] = [deposit('2026-12-02'), deposit('2026-10-02')];
		if (!flown || !plain) throw new Error('nothing stands');
		expect(flown.h / plain.h).toBeGreaterThan(1.1);
		expect(Math.abs(flown.high.peak - plain.high.peak)).toBeGreaterThan(10);
	});

	it('MA-503 R1-f403: a small one is measured by the small drawing it gets, and covers its amount with that', () => {
		for (const kind of KINDS) {
			const even = WHATS[kind].flatMap((what) => [1, 0.004].map((part) => ({ id: what + String(part), what, part })));
			const { all } = layout(kind, even, false);
			const [first] = all;
			if (!first) throw new Error('nothing stands');
			expect(all.some((t) => t.small)).toBe(true);
			for (const t of all) {
				expect(Math.abs(covers(t) / covers(first) / t.thing.part - 1), `${t.what} ${String(t.small)}`).toBeLessThan(
					0.04
				);
			}
		}
	});

	it('MA-503 R1-f403: two homes being built cover as much, however far up the walls of each are', () => {
		for (const part of [1, 0.01]) {
			const things = [0, 0.3, 1].map((drawn) => ({ id: String(drawn), part, built: false, drawn }));
			const { all } = layout('property', [...things, { id: 'big', part: 1 }], false);
			const own = things.map(({ id }) => all.find((t) => t.thing.id === id));
			for (const t of own) expect(t && own[0] && covers(t) / covers(own[0])).toBeCloseTo(1, 1);
		}
	});

	it('MA-501 R1-f408: the day is the household’s: half past midnight in British Summer Time is the next day', () => {
		vi.useFakeTimers({ now: new Date('2027-05-31T23:30:00Z') });
		try {
			const things = ['2027-05-31', '2027-06-01', '2027-07-02'].map((pays) => ({ id: pays, part: 1, pays }));
			const flown = layout('deposits', things, false).all.filter((t) => t.look.soon);
			expect(flown.map((t) => t.thing.id).sort()).toEqual(['2027-06-01', '2027-07-02']);
		} finally {
			vi.useRealTimers();
		}
	});

	it.each(KINDS)('MA-497: %s holds none, one, five, 30 or 200 on its land, each once', (kind) => {
		for (const n of [0, 1, 5, 7, 8, 30, 200]) {
			const { rows, all, wide, top } = layout(kind, lot(kind, n), false);
			expect(all).toHaveLength(n);
			const stood = rows.flatMap((r) => r.stood);
			expect(new Set(stood.map((t) => t.thing.id)).size).toBe(n);
			expect(stood).toHaveLength(n);
			for (const t of all) {
				for (const v of [t.x, t.y, t.s, t.w, t.h]) expect(Number.isFinite(v)).toBe(true);
				expect(t.s).toBeGreaterThan(0);
				expect(Math.abs(t.x)).toBeLessThan(HALF);
			}
			expect(wide).toBeGreaterThanOrEqual(106);
			expect(top).toBeGreaterThanOrEqual(24);
		}
	});

	it.each(KINDS)(
		'MA-497: while amounts are hidden everything on %s is as large as the rest, and the order is not theirs',
		(kind) => {
			const things = lot(kind, 12, () => ({ up: 0.3, down: 0.1 }));
			const { all } = layout(kind, things, true);
			const areas = all.map(covers);
			expect(Math.max(...areas) / Math.min(...areas)).toBeCloseTo(1, 1);
			for (const { thing, look } of all) {
				expect(thing.part).toBe(1);
				expect('up' in thing || 'down' in thing).toBe(false);
				expect([look.up, look.down, look.hidden]).toEqual([undefined, undefined, true]);
			}
			expect(all.map((t) => t.thing.id)).not.toEqual(things.map((t) => t.id));
			// the same order whichever is the largest
			const other = things.map((t, i) => ({ ...t, part: (i + 1) / 12 }));
			expect(veiled(other).map((t) => t.id)).toEqual(veiled(things).map((t) => t.id));
		}
	);

	it('MA-503: each thing is its record’s own picture; a home being built is one whatever it will be', () => {
		const what = (kind: IsleKind, thing: Partial<WorldThing>) =>
			layout(kind, [{ id: 'a', part: 1, ...thing }], false).all[0]?.what;
		expect(what('property', { what: 'villa' })).toBe('villa');
		expect(what('property', { what: 'flat', built: false })).toBe('building');
		expect(what('deposits', { what: 'ppf' })).toBe('ppf');
		expect(what('cash', {})).toBe('savings_account');
	});

	it('MA-503: the largest is as large on its island whatever it is, and a few may stand larger', () => {
		for (const what of WHATS.property) {
			const { all } = layout('property', [{ id: 'a', part: 1, what }, { id: 'b', part: 0.1 }], false); // prettier-ignore
			expect(all[0] && covers(all[0]) / COVER.property / 0.84 ** 2).toBeCloseTo(1, 1);
		}
		const one = layout('cash', some(1), false).all[0];
		const five = layout('cash', some(5), false).all[0];
		expect(one && five && covers(one) > covers(five)).toBe(true);
	});

	it('MA-503: a deposit that pays within the month flies its flag, and nothing else does', () => {
		const pays = ['2026-12-01', '2026-12-02', '2027-01-02', '2027-01-03', undefined];
		const things = pays.map((day, i) => ({ id: String(i), part: 1, ...(day ? { pays: day } : {}) }));
		const flown = (kind: IsleKind) =>
			layout(kind, things, false, '2026-12-02')
				.all.filter((t) => t.look.soon)
				.map((t) => t.thing.pays);
		expect(flown('deposits')).toEqual(['2026-12-02', '2027-01-02']);
		expect(flown('investments')).toEqual([]);
	});

	it('MA-497: an investment worth nothing keeps its place, small', () => {
		const { all } = layout(
			'investments',
			[
				{ id: 'a', part: 1 },
				{ id: 'b', part: 0, down: 1 }
			],
			false
		);
		expect(all[1]?.s).toBeGreaterThan(0);
		expect(all[1]?.s ?? 1).toBeLessThan((all[0]?.s ?? 0) * 0.2);
	});

	it('MA-497: deposits stand on terraces by the year they pay, the soonest lowest and those with no day on top', () => {
		const at = (...years: (number | null)[]) =>
			byYear(years.map((y) => (y ? { pays: `${String(y)}-01-02` } : {}))).map((g) =>
				g.map((t) => ('pays' in t ? t.pays.slice(0, 4) : 'none'))
			);
		expect(at(2029, null, 2027, 2028, 2031, 2040, 2027)).toEqual([
			['2027', '2027'],
			['2028'],
			['2029'],
			['2031'],
			['2040'],
			['none']
		]);
		expect(at(null, null)).toEqual([['none', 'none']]);
		const { steps } = layout('deposits', lot('deposits', 20), false);
		for (const [i, step] of steps.entries()) {
			expect(step.y).toBeLessThan(steps[i - 1]?.y ?? Infinity);
			for (const t of step.stood) expect(Math.abs(t.x) + t.w / 2).toBeLessThanOrEqual(step.half);
		}
	});
});

describe('the ground of a drawn island', () => {
	it.each(KINDS)('MA-497: the rock under %s is deepest in its middle and is gone at its edge', (kind) => {
		expect(face(kind)).toBeGreaterThan(1000);
		expect(under(kind, 0)).toBeGreaterThan(depth(kind) * 0.8);
		expect(under(kind, 0)).toBeGreaterThan(under(kind, 95));
		expect(under(kind, 0)).toBeGreaterThan(under(kind, -95));
	});
});

describe('what is owed, as stones', () => {
	const stones: WorldStone[] = [
		{ id: 'small', part: 0.02, on: 'property' },
		{ id: 'large', part: 0.3, on: 'property', links: 6 },
		{ id: 'mid', part: 0.05, on: 'property', links: 200 },
		{ id: 'paid', part: 0, on: 'property' },
		{ id: 'card', part: 0.01 },
		{ id: 'car', part: 0.04 }
	];

	it('MA-497: a stone is to its island what the loan is to what the island holds', () => {
		const hung = hang('property', 0.8, stones, false);
		expect(hung.map((h) => h.stone.id)).toEqual(['large', 'mid', 'small']);
		for (const h of hung) expect((h.w * h.h) / face('property')).toBeCloseTo(h.stone.part / 0.8, 6);
		expect(hung[0]).toMatchObject({ x: 0, main: true, links: 6 });
		expect(hung[1]?.links).toBeGreaterThanOrEqual(40);
	});

	it('MA-497: no two that hang touch, few or many', () => {
		for (const n of [1, 3, 7, 9]) {
			const many = Array.from({ length: n }, (_, i): WorldStone => ({
				id: `s${String(i)}`,
				part: 0.08,
				on: 'pensions'
			}));
			const hung = hang('pensions', 0.5, many, false);
			expect(hung).toHaveLength(Math.min(n, 7));
			for (const [i, a] of hung.entries())
				for (const b of hung.slice(i + 1)) {
					const beside = Math.abs(a.x - b.x) >= (a.w + b.w) / 2;
					const below = Math.abs(a.y + a.long + a.h / 2 - (b.y + b.long + b.h / 2)) >= (a.h + b.h) / 2;
					expect(beside || below).toBe(true);
				}
		}
	});

	it('MA-497: hidden, the stones are alike and their order says nothing', () => {
		const hung = hang('property', 0.8, stones, true);
		expect(new Set(hung.map((h) => h.w)).size).toBe(1);
		const lain = lying(stones, new Set(hung.map((h) => h.stone.id)), true);
		expect(new Set(lain.map((h) => h.w)).size).toBe(1);
		const turned = stones.map((s, i) => ({ ...s, part: s.part && (i + 1) / 10 }));
		expect(sorted(turned, true).map((s) => s.id)).toEqual(sorted(stones, true).map((s) => s.id));
	});

	it('MA-497: the rest lie on the ground by size, a repaid one nowhere, left and right by turns and apart', () => {
		const lain = lying(stones, new Set(['large', 'mid', 'small']), false);
		expect(lain.map((l) => l.stone.id)).toEqual(['car', 'card']);
		for (const l of lain) expect(l.w * l.h).toBeCloseTo(l.stone.part, 9);
		const xs = Array.from({ length: 6 }, (_, i) => lieAt(i, 6, 1000));
		expect(xs.map(Math.sign)).toEqual([-1, 1, -1, 1, -1, 1]);
		const inOrder = [...xs].sort((a, b) => a - b);
		for (const [i, x] of inOrder.entries()) {
			expect(Math.abs(x)).toBeLessThan(500);
			if (i) expect(x - (inOrder[i - 1] ?? 0)).toBeGreaterThan(60);
		}
		expect(lieAt(0, 1, 400)).toBeLessThan(0);
	});

	it('MA-497: a chain has the links it is told', () => {
		const links = (n: number): number =>
			drawn((p) => {
				chain(p, n, 7);
			}).length;
		expect([1, 2, 7].map(links)).toEqual([1, 2, 7]);
	});
});
