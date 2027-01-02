/* The plan both pictures of the home being paid for are built on (MA-504): what is owned fills the front, what is owed
 * never stands higher, and a finger finds what it is on. */
import { describe, expect, it } from 'vitest';
import {
	arrivalAt, aspectOf, crumple, cutAt, faceOf, glowOf, inOrder, land, loanAt, monthAt, partAt, planOf, quietIn, roomIn,
	stackAt, sunAt, TALL, topAt, wallAt, widthFor
} from './plan.ts'; // prettier-ignore
import { houseData, loan, LOANS, PARTS } from './testing.ts';

const PHONE = 0.44;
const plan = planOf(houseData(), false, PHONE);
const names = (month: number): string[] =>
	stackAt(plan, month)
		.filter(({ y0, y1 }) => y1 > y0)
		.map(({ cloth }) => cloth.id);

describe('what is owned', () => {
	it('MA-504: the storeys stand one on the other, each as high as its share, and fill the front', () => {
		let foot = 0;
		plan.storeys.forEach((storey, i) => {
			expect(storey.y).toBeCloseTo(foot);
			expect(storey.h).toBeCloseTo(TALL * (PARTS[i]?.share ?? 0));
			foot += storey.h;
		});
		expect(foot).toBeCloseTo(TALL);
	});
	it('MA-504: shares that do not add up to one still fill it, and a kind with nothing has no storey', () => {
		const parts = PARTS.map((p, i) => ({ ...p, share: i === 1 ? 0 : p.share / 2 }));
		const { storeys } = planOf(houseData({ parts }), false, PHONE);
		expect(storeys.map(({ id }) => id)).toEqual(['property', 'investments', 'deposits', 'cash']);
		expect(storeys.reduce((sum, { h }) => sum + h, 0)).toBeCloseTo(TALL);
	});
	it('MA-504: every window is inside its own storey, and behind the cloth or before it', () => {
		for (const aspect of [0.3, PHONE, 0.9, 1.6]) {
			const wide = planOf(houseData(), false, aspect);
			for (const { h, sashes } of wide.storeys) {
				expect(sashes.length).toBeGreaterThan(0);
				for (const s of sashes) {
					expect(s.y).toBeGreaterThan(0);
					expect(s.y + s.h).toBeLessThan(h);
					expect(s.x > wide.xs).toBe(s.side);
				}
			}
		}
	});
	it('MA-504: the door is on the ground, and a house whose ground floor is too low for one has none', () => {
		expect(plan.door?.y).toBe(0);
		expect(plan.storeys.filter(({ door }) => door)).toHaveLength(1);
		const low = planOf(houseData({ parts: [...PARTS].reverse() }), false, PHONE);
		expect(low.storeys[0]?.style).toBe('frieze');
		expect(low.door).toBeNull();
	});
	it('MA-504: under cloth from side to side there is no room for a door', () => {
		const all = planOf(houseData({ wide: 1 }), false, PHONE);
		expect(all.door).toBeNull();
		expect(all.storeys[0]?.sashes.every(({ side }) => side)).toBe(true);
	});
	it('MA-504: a laptop has room for a wider house than a phone', () => {
		expect(widthFor(1.5)).toBeGreaterThan(widthFor(PHONE));
		expect(widthFor(9)).toBe(widthFor(2));
	});
});

describe('what is owed', () => {
	it('MA-504: the last to end is at the foot, and the first to end on top', () => {
		expect(plan.cloths.map(({ id }) => id)).toEqual(['mortgage', 'home_loan', 'car']);
	});
	it('MA-504: a loan that has ended has no cloth, and the rest stay', () => {
		expect(names(0)).toEqual(['mortgage', 'home_loan', 'car']);
		expect(names(12)).toEqual(['mortgage', 'home_loan']);
		expect(names(40)).toEqual(['mortgage']);
		expect(names(60)).toEqual([]);
		expect(plan.clear).toBe(60);
	});
	it('MA-504: the cloth only comes down', () => {
		for (let m = 1; m < plan.months; m++) expect(topAt(plan, m)).toBeLessThan(topAt(plan, m - 1));
	});
	it('MA-504: the cloth never stands taller than the house, however much is owed and whenever', () => {
		const grows = { id: 'grows', tall: 0.9, left: [1, 1.6, 2, 1] };
		for (const loans of [
			[loan('a', 2, 50), loan('b', 1, 20)],
			[grows, loan('c', 0.4, 60)]
		]) {
			const more = planOf(houseData({ loans }), false, PHONE);
			for (let m = 0; m < more.months; m += 0.5) expect(topAt(more, m)).toBeLessThanOrEqual(TALL + 1e-9);
		}
	});
	it('MA-504: a loan with no end stays to the last month, under the others', () => {
		const loans = [loan('car', 0.2, 12), { id: 'card', tall: 0.1, left: [1, 1] }];
		const stays = planOf(houseData({ loans }), false, PHONE);
		expect(stays.cloths.map(({ id }) => id)).toEqual(['card', 'car']);
		expect(topAt(stays, 60)).toBeCloseTo(1);
		expect(stays.clear).toBe(60);
	});
	it('MA-504: an end nobody sent is read from what is left, and one already over hangs nowhere', () => {
		const sent = [
			{ id: 'a', tall: 0.2, left: [1, 0.5, 0] },
			{ id: 'over', tall: 0.2, left: [0] },
			{ id: 'empty', tall: 0, left: [] }
		];
		expect(inOrder(sent).map(({ loan: { id }, end }) => [id, end])).toEqual([['empty', Infinity], ['a', 2]]); // prettier-ignore
		expect(planOf(houseData({ loans: sent }), false, PHONE).cloths.map(({ id }) => id)).toEqual(['a']);
		expect(topAt(planOf(houseData({ loans: [{ id: 'empty', tall: 0.1, left: [] }] }), false, PHONE), 3)).toBe(0);
	});
	it('MA-504: nothing owed is a house with no cloth at all', () => {
		const ours = planOf(houseData({ loans: [] }), false, PHONE);
		expect([ours.w, ours.clear, topAt(ours, 0)]).toEqual([0, 0, 0]);
		expect(faceOf(ours, 0, 'owed')).toBeNull();
		expect(ours.storeys.flatMap(({ sashes }) => sashes).some(({ side }) => side)).toBe(false);
	});
});

describe('amounts hidden', () => {
	const even = planOf(houseData(), true, PHONE);
	it('MA-504: hidden is even: every storey and every loan is as high as the next', () => {
		const same = (all: number[]): void => {
			for (const one of all) expect(one).toBeCloseTo(all[0] ?? NaN);
		};
		same(even.storeys.map(({ h }) => h));
		same(stackAt(even, 0).map(({ y0, y1 }) => y1 - y0));
	});
	it('MA-504: another household with other amounts looks the same', () => {
		const parts = PARTS.map((p, i) => ({ ...p, share: (i + 1) / 15 }));
		const loans = LOANS.map((l, i) => ({ ...l, tall: i ? 0 : 0.9, left: [1, 0.9] }));
		const other = planOf(houseData({ parts, loans, wide: 0.9 }), true, PHONE);
		const drawn = ({ storeys, xs }: typeof even) => [xs, storeys.map(({ h, sashes }) => [h, sashes])];
		expect(drawn(other)).toEqual(drawn(even));
		expect(stackAt(other, 5).map(({ y1 }) => y1)).toEqual(stackAt(even, 5).map(({ y1 }) => y1));
	});
	it('MA-504: a loan keeps its height until the month it ends', () => {
		expect(topAt(even, 11)).toBe(topAt(even, 0));
		expect(topAt(even, 12)).toBeLessThan(topAt(even, 11));
	});
	it('MA-504 R1-a1: loans that end together, or never, stand in one order whichever was sent first', () => {
		const stays = (id: string, tall: number) => ({ id, tall, left: [1, 1] });
		const loans = [loan('b', 0.6, 24), loan('a', 0.01, 24), stays('d', 0.3), stays('c', 0.2)];
		for (const sent of [loans, loans.toReversed()])
			for (const even of [true, false])
				expect(planOf(houseData({ loans: sent }), even, PHONE).cloths.map(({ id }) => id)).toEqual([
					'c',
					'd',
					'a',
					'b'
				]);
	});
});

describe('nothing owned yet', () => {
	const plot = planOf(houseData({ parts: [] }), false, PHONE);
	it('MA-504: a plot, where only what is owed can be pressed', () => {
		expect([plot.empty, plot.storeys, plot.cloths]).toEqual([true, [], []]);
		expect(partAt(plot, 0, 0, 0.3)).toBe('owed');
		expect(partAt(plot, 0, 0, 5)).toBeNull();
		expect(faceOf(plot, 0, 'owed')).toMatchObject({ y0: 0, cloth: false });
		expect(faceOf(plot, 0, 'ours')).toBeNull();
		const bare = planOf(houseData({ parts: [], loans: [] }), false, PHONE);
		expect(wallAt(bare, 0.3)).toBeNull();
		expect(faceOf(bare, 0, 'owed')).toBeNull();
	});
});

describe('a finger', () => {
	it('MA-504: on our side it finds the storey, on the other the loan, and over them the roof', () => {
		const ours = (plan.x0 + plan.xs) / 2;
		const theirs = (plan.xs + plan.x1) / 2;
		expect(partAt(plan, 0, ours, 2)).toBe('property');
		expect(partAt(plan, 0, ours, 6)).toBe('pensions');
		expect(partAt(plan, 0, ours, TALL + 1)).toBe('end');
		expect(partAt(plan, 0, theirs, 2)).toBe('mortgage');
		expect(partAt(plan, 0, theirs, 7.5)).toBe('car');
		expect(partAt(plan, 0, theirs, 9)).toBe('deposits');
		expect(partAt(plan, 60, theirs, 2)).toBe('property');
		expect(partAt(plan, 0, theirs, 2, false)).toBe('property');
		expect(partAt(plan, 0, plan.x1 + 2, 2)).toBeNull();
		expect(partAt(plan, 0, ours, -2)).toBeNull();
	});
	it('MA-504: a loan too thin to hit answers from beside it', () => {
		const loans = [loan('mortgage', 0.5, 60), loan('thin', 0.0001, 12)];
		const thin = planOf(houseData({ loans }), false, PHONE);
		expect(loanAt(thin, 0, 5.1)).toBe('thin');
		expect(loanAt(thin, 60, 3)).toBe('owed');
	});
	it('MA-504: pulled to a height, the cloth answers the month that ends there', () => {
		for (const month of [0, 7, 30, 60]) expect(monthAt(plan, topAt(plan, month), 20)).toBe(month);
		expect(monthAt(plan, 99, 20)).toBe(0);
		// where every month is as high it stays
		const even = planOf(houseData(), true, PHONE);
		expect(monthAt(even, topAt(even, 3), 3)).toBe(3);
		expect(monthAt(even, topAt(even, 12), 3)).toBe(12);
	});
	it('MA-504: each name has its place: a storey’s is on our side, a loan’s on its cloth', () => {
		expect(faceOf(plan, 0, 'property')).toMatchObject({ x1: plan.xs, y0: 0, cloth: false });
		expect(faceOf(plan, 0, 'mortgage')).toMatchObject({ x0: plan.xs, y0: 0, cloth: true });
		expect(faceOf(plan, 0, 'owed')?.y1).toBeCloseTo(topAt(plan, 0));
		expect(faceOf(plan, 0, 'owned')).toMatchObject({ x0: plan.x0, x1: plan.x1, y1: TALL });
		expect(faceOf(plan, 0, 'ours')).toMatchObject({ x0: plan.x0, x1: plan.xs, y1: TALL });
		expect(faceOf(plan, 0, 'nobody')).toBeNull();
	});
});

describe('what is lit', () => {
	const pane = { x: 1, up: 4, h: 1, side: true };
	it('MA-504: a window behind the cloth lights once that has come down past it', () => {
		expect(glowOf(pane, 8)).toBe(0);
		expect(glowOf(pane, 3)).toBe(1);
		expect(glowOf({ ...pane, side: false }, 8)).toBe(1);
	});
	it('MA-504: nothing of theirs is all pale, all of it none, and even a little is seen', () => {
		expect(cutAt(plan, 0)).toBeLessThan(plan.x0);
		expect(cutAt(plan, 1)).toBeGreaterThan(plan.x1);
		expect(cutAt(plan, 0.02)).toBeGreaterThan(plan.x0 + 0.2);
	});
	it('MA-504: it arrives in the order the sum is read: the storeys, the lights, then the cloth', () => {
		const start = arrivalAt(0, plan);
		expect([start.storey(0), start.lit(pane), start.cloth, start.sunk]).toEqual([1e-4, 0, 0, 1]);
		const half = arrivalAt(0.5, plan);
		expect(half.storey(0)).toBe(1);
		expect(half.lit({ x: plan.x0, up: 0 })).toBeGreaterThan(half.lit({ x: plan.x1, up: TALL }));
		expect(half.cloth).toBe(0);
		const end = arrivalAt(1, plan);
		expect([end.storey(4), end.lit(pane), end.cloth, end.crane, end.sunk, end.roof]).toEqual([1, 1, 1, 0, 0, 1]);
		expect([land(0), land(1)].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([0, 1]);
		expect(crumple(0.2, 0.5, 0.3)).toBe(1);
		expect(crumple(1, 0.5, 0.3)).toBeCloseTo(0.3);
	});
});

describe('the room it stands in', () => {
	const pad = { top: 100, right: 90, bottom: 200, left: 90 };
	it('MA-504: it is what the page leaves, and never nothing', () => {
		expect(roomIn({ w: 390, h: 760, pad })).toEqual({ w: 210, h: 460 });
		expect(roomIn({ w: 100, h: 100, pad })).toEqual({ w: 60, h: 60 });
		expect(aspectOf({ w: 390, h: 760, pad })).toBeCloseTo(210 / 460);
	});
	it('MA-504: no star stands where the total is written, over a phone’s picture or beside a laptop’s', () => {
		expect(quietIn({ w: 390, h: 760, pad })).toEqual({ x: 0, y: 100 });
		expect(quietIn({ w: 1100, h: 640, pad: { ...pad, right: 600 } }).x).toBe(490);
	});
	it('MA-504: the sun goes from the left of the house to its right, and stays in the picture', () => {
		const glass = { w: 390, h: 760, pad };
		expect(sunAt(glass, 16, 0)).toBeLessThan(90);
		expect(sunAt(glass, 16, 1)).toBeGreaterThan(300);
		expect(sunAt(glass, 16, 1)).toBeLessThan(390);
	});
});
