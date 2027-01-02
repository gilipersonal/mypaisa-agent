import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import { sizeOf } from '#lib/pictures/solid/things.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { measureOf } from './measures.ts';
import { TIMES } from './testing.ts';

const S = makeStuff(THREE, false);
const COUNTRIES = ['UK', 'IN'] as const;
const WHATS = Object.keys(TIMES) as AssetWhat[];

/** The highest point that the shapes' own corners name: enough to tell a wrong height from a right one. */
function topOf(shapes: readonly Shape[]): number {
	return Math.min(
		...shapes.map(({ tag, at, kids }) => {
			if (tag === 'g') return at.transform === undefined ? topOf(kids) : 0;
			if (tag === 'rect') return Number(at.y);
			if (tag === 'ellipse') return Number(at.cy) - Number(at.ry);
			const first = /^M\s*-?[\d.]+[ ,]?(-?[\d.]+)/.exec(String(at.d ?? ''));
			return first ? Number(first[1]) : 0;
		})
	);
}

describe.each(WHATS)('MA-501: the measure of a %s', (what) => {
	test('MA-501: is the size of its picture in 3D, in both countries', () => {
		for (const country of COUNTRIES) {
			const is = measureOf(what, country);
			const made = sizeOf(S, what, { country });
			expect(Math.abs(is.w - made.w), `${country} across`).toBeLessThan(0.03);
			expect(Math.abs(is.h - made.h), `${country} high`).toBeLessThan(0.03);
		}
	});
	test('MA-501: is as high as its picture on paper', () => {
		for (const country of COUNTRIES) {
			const top = -topOf(flatOf(what, { night: false, small: false, country, id: 'x' }));
			expect(top, country).toBeLessThanOrEqual(measureOf(what, country).flat + 4);
			expect(top, country).toBeGreaterThan(measureOf(what, country).flat * 0.5);
		}
	});
});
