/* The home being paid for without 3D (MA-504), by what its SVG shows at one moment. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeNode } from '../flat/testing.ts';
import { flatHouse } from './flat.ts';
import { keepHouse } from './keeper.ts';
import { houseData, housePage, loan, LOANS, type HousePage } from './testing.ts';
import type { House, HouseOptions } from './types.ts';

let page: HousePage;
let house: House;

function open(over: Partial<HouseOptions> = {}): void {
	const o = page.options({ calm: true, ...over });
	const keeper = keepHouse(o);
	keeper.stand(() => flatHouse(o));
	({ house } = keeper);
}
beforeEach(() => {
	page = housePage();
});
afterEach(() => {
	house.free();
	vi.unstubAllGlobals();
});

const everything = (node: FakeNode = page.host): FakeNode[] => [node, ...node.childNodes.flatMap((n) => everything(n))];
const number = (node: FakeNode, name: string): number => Number(node.attributes.get(name));
/** The cloths' fronts: they stand in the group just before the pleats, and have a width of their own. */
function cloths(): { high: number; top: number; fill: string }[] {
	const pleats = everything().find((n) => n.tag === 'rect' && n.attributes.get('fill')?.includes('pleats'));
	const under = pleats?.parent?.childNodes[0];
	return (under?.childNodes ?? [])
		.filter(({ tag }) => tag === 'rect')
		.map((n) => ({ high: number(n, 'height'), top: -number(n, 'y'), fill: n.attributes.get('fill') ?? '' }));
}
const standing = (): number => cloths().filter(({ high }) => high > 0).length;
const turned = (word: string): FakeNode[] => everything().filter((n) => n.attributes.get('transform')?.includes(word));
const inSky = (): string[] =>
	everything()
		.filter(({ tag }) => tag === 'stop')
		.map((n) => n.attributes.get('stop-color') ?? '');
const go = (month: number): void => {
	house.month(month);
	page.run(32);
};

describe('the flat house', () => {
	it('MA-504: a loan that has ended has no cloth, and with the last of them the flag is up', () => {
		open();
		expect(standing()).toBe(3);
		go(12);
		expect(standing()).toBe(2);
		go(40);
		expect(standing()).toBe(1);
		const before = everything().filter((n) => n.attributes.get('opacity') === '1').length;
		go(60);
		expect(standing()).toBe(0);
		expect(everything().filter((n) => n.attributes.get('opacity') === '1').length).not.toBe(before);
	});
	it('MA-504 R1-a2: each loan’s cloth is as high as what is owed on it, in a house 10 high, and hangs on the one under it', () => {
		open();
		const near = (all: number[]): number[] => all.map((n) => Math.round(n * 100) / 100);
		expect(near(cloths().map(({ high }) => high))).toEqual([5, 2, 1]);
		expect(near(cloths().map(({ top }) => top))).toEqual([5, 7, 8]);
		go(30);
		expect(near(cloths().map(({ high }) => high))).toEqual([2.5, 0.33, 0]);
	});
	it('MA-504: each loan’s part is its own shade', () => {
		open();
		expect(new Set(cloths().map(({ fill }) => fill)).size).toBe(3);
	});
	it('MA-504: hidden is even: every loan’s cloth is as high', () => {
		open({ even: true });
		const highs = cloths().map(({ high }) => high);
		for (const high of highs) expect(high).toBeCloseTo(highs[0] ?? NaN, 2);
	});
	it('MA-504: the sky goes with the months, by day and by night', () => {
		open();
		const morning = inSky();
		go(60);
		expect(inSky()).not.toEqual(morning);
		house.free();
		open({ night: true });
		expect(everything().filter(({ tag }) => tag === 'circle').length).toBeGreaterThan(20);
		expect(inSky()).not.toEqual(morning);
	});
	it('MA-504: no star stands where the total is written', () => {
		page = housePage(1100, 640);
		open({ night: true, pad: { right: 600 } });
		const stars = everything().filter(({ tag, attributes }) => tag === 'circle' && !attributes.has('fill'));
		expect(stars.length).toBeGreaterThan(3);
		for (const star of stars) expect(number(star, 'cx') < 490 || number(star, 'cy') > 124).toBe(true);
	});
	it('MA-504: one person’s part: the cloth is lifted off and what is not theirs goes pale', () => {
		open();
		const pale = (): number =>
			everything().filter((n) => n.tag === 'rect' && n.attributes.get('opacity') === '0.82').length;
		expect(pale()).toBe(0);
		house.part({ property: 0.5 });
		page.run(32);
		expect(pale()).toBe(5);
		const pleats = everything().find((n) => n.tag === 'rect' && n.attributes.get('fill')?.includes('pleats'));
		expect(pleats?.parent?.attributes.get('opacity')).toBe('0');
	});
	it('MA-504: a loan’s end: its cloth comes down in its own shade, and is gone', () => {
		open({ calm: false });
		const car = cloths()[2]?.fill ?? '';
		const falls = (): FakeNode[] =>
			everything().filter(
				(n) => n.tag === 'path' && n.attributes.get('fill') === car && n.attributes.get('opacity') !== '0'
			);
		go(11);
		expect(falls()).toHaveLength(0);
		house.month(12);
		page.run(200);
		expect(falls()).toHaveLength(1);
		const high = falls()[0]?.attributes.get('transform');
		page.run(200);
		expect(falls()[0]?.attributes.get('transform')).not.toBe(high);
		page.run(160);
		expect(Number(falls()[0]?.attributes.get('opacity'))).toBeLessThan(1);
		page.run(1500);
		expect(falls()).toHaveLength(0);
	});
	it('MA-504: nothing owned is a plot with its crane, and nothing at all to owe one without', () => {
		open({ data: houseData({ parts: [] }) });
		expect(cloths()).toEqual([]);
		expect(house.at('owed').seen).toBe(true);
		house.free();
		open({ data: houseData({ loans: [] }) });
		expect(turned('scale').length).toBeGreaterThan(0);
		expect(house.at('owed').seen).toBe(false);
	});
	it('MA-504: a wide house whose ground floor is low has neither door nor path to one', () => {
		page = housePage(1440, 800);
		const parts = [...houseData().parts].reverse();
		open({ data: houseData({ parts, wide: 1, loans: [loan('a', 1, 60)] }), pad: {} });
		expect(standing()).toBe(1);
	});
	it('MA-504: put up again it is there once, and freed it leaves nothing', () => {
		open({ data: houseData({ loans: LOANS }) });
		house.hide(true);
		page.resize(1100, 640);
		expect(page.host.childNodes.filter(({ tag }) => tag === 'svg')).toHaveLength(1);
		house.free();
		expect(page.host.childNodes).toEqual([]);
	});
});
