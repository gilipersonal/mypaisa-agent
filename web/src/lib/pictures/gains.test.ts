import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { topOf } from '#lib/world/flat/front.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { InvestmentWhat } from '#lib/wealth/what.ts';
import { benchOf } from './bench.ts';
import { INVESTMENTS as FLATS } from './flat/investments.ts';
import type { InvestmentLook } from './gain.ts';
import { paintsOf } from './paints.ts';
import { PicPen } from './pen.ts';
import type { SolidInvestmentLook } from './solid/investment-parts.ts';
import { INVESTMENTS as SOLIDS } from './solid/investments.ts';
import { heapsOf, pouredOut } from './solid/things.ts';

const S = makeStuff(THREE, false);
const WHATS: readonly InvestmentWhat[] = ['share', 'mutual_fund', 'oeic', 'etf', 'commodity', 'investment_account'];

/** What can be read off a picture, in its own units: how high it stands with its frame, where its green begins, and how
 * much green there is to see. */
interface Read {
	top: number;
	from: number;
	green: number;
}
type Picture = (o: InvestmentLook) => Read;

/* ---------- flat ---------- */

const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);
const greenInk = (fill: string): boolean => {
	const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16));
	return fill.startsWith('#') && g > r + 12 && g > b + 12;
};
const lowest = ({ tag, at }: Shape): number =>
	tag === 'rect'
		? -Number(at.y) - Number(at.height)
		: Math.min(...[...String(at.d).matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => -Number(y)));
const flat =
	(what: InvestmentWhat, small: boolean): Picture =>
	(o) => {
		const pen = new PicPen({ tone: 'c4', night: false, small });
		FLATS[what](pen, { free: true, ...o });
		const greens = all(pen.shapes).filter(({ at }) => greenInk(String(at.fill)));
		return {
			top: topOf(pen.shapes).h,
			from: Math.min(...greens.map(lowest)),
			green: greens.filter(({ tag }) => tag === 'rect').reduce((sum, { at }) => sum + Number(at.width), 0)
		};
	};

/* ---------- in 3D ---------- */

const solid =
	(what: InvestmentWhat, low: boolean, form = '', tiny = false): Picture =>
	(look) => {
		const heaps = heapsOf(S);
		const { draw, low: cut = draw } = SOLIDS[what];
		const o: SolidInvestmentLook = { form: `${form} bare`, ...look, low, tiny, s: S, die: () => 0.5 };
		const place = benchOf(S, heaps.poured, heaps.lit, new THREE.Matrix4());
		(low ? cut : draw)(place, paintsOf(S, 'c4'), o);
		const read: Read = { top: 0, from: Infinity, green: 0 };
		pouredOut(S, heaps).traverse((one) => {
			if (!(one instanceof THREE.Mesh)) return;
			const { geometry } = one as THREE.Mesh;
			const [at, colour] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
			const point = (i: number) => new THREE.Vector3().fromBufferAttribute(at, i);
			for (let i = 0; i < at.count; i++) {
				read.top = Math.max(read.top, at.getY(i));
				if (colour.getY(i) <= Math.max(colour.getX(i), colour.getZ(i)) * 1.05) continue;
				read.from = Math.min(read.from, at.getY(i));
				if (i % 3 === 0) read.green += new THREE.Triangle(point(i), point(i + 1), point(i + 2)).getArea();
			}
		});
		return read;
	};

const PICTURES: [name: string, what: InvestmentWhat, read: Picture][] = [
	...WHATS.flatMap((what): [string, InvestmentWhat, Picture][] => [
		[`${what}, flat and large`, what, flat(what, false)],
		[`${what}, flat and small`, what, flat(what, true)],
		[`${what}, in 3D`, what, solid(what, false)]
	]),
	['a share, one of hundreds in 3D', 'share', solid('share', true, '', true)],
	...['', 'round', 'step', 'wedge', 'twin'].flatMap((form): [string, InvestmentWhat, Picture][] => [
		[`a share's ${form || 'plain'} tower, in 3D`, 'share', solid('share', false, form)],
		[`a share's ${form || 'plain'} tower, in a crowd in 3D`, 'share', solid('share', true, form)]
	])
];

describe('MA-503 R1-a3: what an investment gained or lost is drawn at its true height', () => {
	test.each(PICTURES)('%s: its frame is its own height times what it fell by', (_, what, read) => {
		/* A whole fall is a frame as high as the thing. So from the top of one, twice that height down is its foot: where its
		 * green ends when all of it is gain. A frame twice as high or half as high as it should be comes down a whole height
		 * or a half from there; a frame that stands on a slope, and a tower of two heights, by a seventh at most. */
		const [whole, more] = [read({ down: 1 }).top, read({ down: 1.2 }).top];
		const own = (more - whole) / 0.2;
		const part = (up: number): number => read({ up }).from;
		const foot = what === 'commodity' ? part(1) : part(0.2) - ((part(0.2) - part(0.6)) / 0.4) * 0.8;
		expect(own).toBeGreaterThan(0);
		expect(Math.abs(whole - 2 * own - foot) / own).toBeLessThan(0.15);
	});

	test.each(PICTURES.filter(([, what]) => what !== 'commodity'))(
		'%s: its green begins as far under its top as it rose',
		(_, what, read) => {
			const foot = read({ down: 1 }).top - ((read({ down: 1.2 }).top - read({ down: 1 }).top) / 0.2) * 2;
			const over = (up: number): number => read({ up }).from - foot;
			/* Of a basket the lowest green is on the shortest company, so it is measured against itself. */
			const high = what === 'share' ? (read({ down: 1 }).top - foot) / 2 : over(0.2) / 0.8;
			for (const up of [0.2, 0.4, 0.6, 0.8])
				expect(Math.abs(over(up) / high - (1 - up)), String(up)).toBeLessThan(0.15);
		}
	);

	test.each(PICTURES.filter(([, what]) => what === 'commodity'))(
		'%s: as much of its bars is in green paper as it rose',
		(_, __, read) => {
			const most = read({ up: 1 }).green;
			for (const up of [0.1, 0.25, 0.5, 0.75])
				expect(Math.abs(read({ up }).green / most - up), String(up)).toBeLessThan(0.05);
		}
	);
});
