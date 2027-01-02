import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import type { InvestmentWhat } from '#lib/wealth/what.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Stuff } from '#lib/world/types.ts';
import { benchOf } from '../bench.ts';
import type { HallLook } from '../gain.ts';
import { paintsOf } from '../paints.ts';
import type { SolidInvestmentLook } from './investment-parts.ts';
import { INVESTMENTS, MARKET_HALL } from './investments.ts';
import { heapsOf, pouredOut } from './things.ts';

const DAY = makeStuff(THREE, false);
const NIGHT = makeStuff(THREE, true);
const PICTURES = { ...INVESTMENTS, hall: MARKET_HALL };
type Name = keyof typeof PICTURES;
const NAMES = Object.keys(PICTURES) as Name[];

type Ask = Omit<SolidInvestmentLook, 's' | 'die'>;

interface Corner {
	x: number;
	y: number;
	z: number;
	r: number;
	g: number;
	b: number;
	/** Lit by itself. */
	lit: boolean;
}
/** Every corner of a picture as it is built, with its colour. */
function corners(name: Name, o: Ask = {}, s: Stuff = DAY): Corner[] {
	const { draw, low = draw } = PICTURES[name];
	const heaps = heapsOf(s);
	const place = benchOf(s, heaps.poured, heaps.lit, new THREE.Matrix4());
	(o.low ? low : draw)(place, paintsOf(s, 'c4'), { ...o, s, die: () => 0.5 });
	return pouredOut(s, heaps).children.flatMap((child) => {
		if (!(child instanceof THREE.Mesh)) return [];
		const mesh = child as THREE.Mesh;
		const [at, colour] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color')];
		return Array.from({ length: at.count }, (_, i): Corner => {
			const [r, g, b] = [colour.getX(i), colour.getY(i), colour.getZ(i)];
			return { x: at.getX(i), y: at.getY(i), z: at.getZ(i), r, g, b, lit: mesh.material === s.skins[1] };
		});
	});
}
const isGreen = ({ r, g, b }: Corner): boolean => g > r * 1.05 && g > b * 1.05;
const top = (all: readonly Corner[]): number => Math.max(...all.map(({ y }) => y));
const foot = (all: readonly Corner[]): number => Math.min(...all.map(({ y }) => y));
const wide = (all: readonly Corner[]): number =>
	Math.max(...all.map(({ x }) => x)) - Math.min(...all.map(({ x }) => x));
const greens = (name: Name, o: Ask, s?: Stuff): Corner[] => corners(name, o, s).filter(isGreen);
const mean = (all: readonly Corner[], of: (corner: Corner) => number): number =>
	all.reduce((sum, corner) => sum + of(corner), 0) / all.length;
/** How much green there is to see on it. */
function green(name: Name, o: Ask): number {
	const all = corners(name, o);
	let sum = 0;
	for (let i = 0; i < all.length; i += 3) {
		const [a, b, c] = all.slice(i, i + 3).map(({ x, y, z }) => new THREE.Vector3(x, y, z));
		if (a && b && c && all.slice(i, i + 3).every(isGreen)) sum += new THREE.Triangle(a, b, c).getArea();
	}
	return sum;
}

describe.each(NAMES)('MA-503: %s in 3D', (name) => {
	test.each([false, true])('is green for what rose, and for nothing else, low %s', (low) => {
		expect(green(name, { low, up: 0.9 })).toBeGreaterThan(green(name, { low, up: 0.2 }));
		expect(green(name, { low, up: 0.4 })).toBeGreaterThan(0);
		for (const o of [{}, { up: 0, down: 0.3 }, { hidden: true, up: 0.4 }, { hidden: false }])
			expect(greens(name, { low, ...o })).toEqual([]);
	});
	test('is green by night too', () => {
		expect(greens(name, { up: 0.6 }, NIGHT).length).toBeGreaterThan(0);
	});
	test('is paler, its blinds down, when amounts are on show and it has no gain on record', () => {
		const light = (o: Ask): number => mean(corners(name, o), ({ r, g, b }) => r + g + b);
		if (name !== 'commodity') expect(light({ hidden: false })).toBeGreaterThan(light({}));
		const windows = (o: Ask): number => corners(name, o, NIGHT).filter(({ lit }) => lit).length;
		expect(windows({ hidden: false })).toBeLessThanOrEqual(windows({}));
		expect(corners(name, { low: true, hidden: false }).length).toBeGreaterThan(0);
	});
});

const FRAMED: readonly Name[] = ['share', 'commodity', 'investment_account', 'hall'];
test.each(FRAMED)('MA-503: a bare frame over a %s is as high as what it fell by', (name) => {
	const [a, b, c] = [0.5, 0.7, 0.9].map((down) => top(corners(name, { down, form: 'round' })));
	if (a === undefined || b === undefined || c === undefined) throw new Error('No frame.');
	expect(b).toBeGreaterThan(a);
	expect(c - b).toBeCloseTo(b - a, 5);
});
test.each(NAMES)('MA-503: only the frame of a %s stands when nothing is left of it', (name) => {
	const empty = corners(name, { down: 0, empty: true });
	const whole = corners(name, { down: 0 });
	expect(empty).not.toEqual(whole);
	expect(top(empty)).toBeLessThanOrEqual(top(whole) + 0.3);
	expect(corners(name, { down: 0, empty: true, low: true }).length).toBeGreaterThan(0);
});
test.each(['mutual_fund', 'oeic', 'etf'] satisfies InvestmentWhat[])(
	'MA-503: a %s has fewer parts in a street of twenty, and a frame on each company that fell',
	(name) => {
		expect(corners(name, { plain: true, up: 0.2 }).length).toBeLessThan(corners(name, { up: 0.2 }).length);
		expect(top(corners(name, { down: 0.9 }))).toBeGreaterThan(top(corners(name, { down: 0.3 })));
	}
);

describe('MA-503: a share', () => {
	const FORMS = ['', 'round', 'step', 'wedge', 'twin'];

	test.each(FORMS.flatMap((form) => [false, true].map((low) => ({ form, low }))))(
		'is fresh from the very height its gain began: $form, low $low',
		({ form, low }) => {
			const [a = 0, b = 0, c = 0] = [0.2, 0.4, 0.6].map((up) =>
				foot(greens('share', { form: `${form} bare`, low, up }))
			);
			/* A band of glass in the few-cornered one is one colour or the other, so its green may begin a little lower. */
			if (low) expect(a - c).toBeGreaterThan(0.5);
			else expect(a - b).toBeCloseTo(b - c, 1);
			expect(a).toBeGreaterThan(b);
		}
	);
	test('has a top of its own for each form, and the plainest for a word it does not know', () => {
		const made = FORMS.map((form) => JSON.stringify(corners('share', { form })));
		expect(new Set(made).size).toBe(FORMS.length);
		expect(corners('share', { form: 'pagoda' })).toEqual(corners('share', { form: '' }));
	});
	test('leaves its price board out when it is one of many', () => {
		expect(wide(corners('share', { form: 'step bare' }))).toBeLessThan(wide(corners('share', { form: 'step' })));
	});
	test('draws the price falling in red', () => {
		const red = (o: Ask, s: Stuff): number =>
			corners('share', o, s).filter(({ r, g, b }) => r > g * 2.2 && b > g * 0.25).length;
		for (const s of [DAY, NIGHT]) expect(red({ down: 0.1 }, s)).toBeGreaterThan(red({ up: 0.1 }, s));
	});
	test('paints no whole roof green for a rise too small to fill a floor', () => {
		const roof = (up: number): number => greens('share', { form: 'round bare', up }).length;
		expect(roof(0.049)).toBeLessThan(roof(0.05));
	});
	test('is a block with one band in a great crowd, with a post for what it fell by', () => {
		const tiny = { low: true, tiny: true, form: 'step' };
		expect(corners('share', tiny).length).toBeLessThan(corners('share', { low: true }).length / 2);
		expect(top(corners('share', { ...tiny, down: 0.5 }))).toBeGreaterThan(top(corners('share', tiny)));
	});
});

describe('MA-503: metal', () => {
	test('is gold, or silver when it says so', () => {
		const yellow = (o: Ask, s: Stuff): number => mean(corners('commodity', o, s), ({ r, b }) => r - b);
		for (const s of [DAY, NIGHT]) expect(yellow({}, s)).toBeGreaterThan(yellow({ form: 'silver' }, s) + 0.1);
	});
	test('wraps the bars that rose from the top down', () => {
		const from = (up: number): number => foot(greens('commodity', { up }));
		expect(from(1)).toBeLessThan(from(0.4));
		expect(from(0.4)).toBeLessThan(from(0.1));
	});
});

describe('MA-503: a market hall', () => {
	test('opens one more stall for one more thing it holds', () => {
		const hall = (o: HallLook): Corner[] => corners('hall', o);
		const count = (n: number): number => hall({ n }).length;
		expect(count(3) - count(2)).toBeGreaterThan(0);
		expect(count(4) - count(3)).toBe(count(3) - count(2));
		expect(hall({ n: 4, hidden: true })).toEqual(hall({ hidden: true }));
	});
});
