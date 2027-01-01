import * as THREE from 'three';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { flatOf } from './flat/pictures.ts';
import Pic from './Pic.svelte';
import { alone, fitOf, sizeOf } from './solid/things.ts';
import { countryFor, lookOf, toneFor, whatOf, WHATS } from './tone.ts';

const S = makeStuff(THREE, false);
const COUNTRIES = ['UK', 'IN'] as const;
const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);

describe.each(WHATS)('the picture of a %s', (what) => {
	test('stands on its foot in 3D, about two across, in both countries', () => {
		for (const country of COUNTRIES) {
			const { w, h, d, y0, face, triangles } = sizeOf(S, what, { country });
			expect(y0).toBeGreaterThan(-0.35);
			expect(Math.max(w, h)).toBeGreaterThan(1.2);
			expect(Math.max(w, h, d)).toBeLessThan(4.6);
			expect(face).toBeGreaterThan(0.4);
			expect(triangles).toBeLessThan(6000);
		}
	});
	test('has a few-cornered self for a crowd', () => {
		expect(sizeOf(S, what, { low: true }).triangles).toBeLessThanOrEqual(260);
	});
	test('covers the area it is asked to, whatever its shape', () => {
		const k = fitOf(S, what, {}, 2);
		expect(sizeOf(S, what).face * k * k).toBeCloseTo(2, 6);
	});
	test('is the same on every visit, and no corner of it is lost', () => {
		const corners = (): number[] => {
			const out: number[] = [];
			alone(S, what, { id: 'one', full: 0.4, up: 0.2, lock: true, n: 7 }).node.traverse((one) => {
				if (one instanceof THREE.Mesh)
					out.push(...((one as THREE.Mesh).geometry.getAttribute('position').array as Float32Array));
			});
			return out;
		};
		const first = corners();
		expect(first.every(Number.isFinite)).toBe(true);
		expect(corners()).toEqual(first);
	});
	test('is drawn flat, large and small, by day and by night, with no number lost', () => {
		for (const country of COUNTRIES)
			for (const night of [false, true])
				for (const small of [false, true]) {
					const shapes = all(flatOf(what, { country, night, small, id: 'one', full: 0.4, up: 0.2, lock: true, n: 7 }));
					expect(shapes.length).toBeGreaterThan(0);
					const said = JSON.stringify(shapes);
					expect(said).not.toMatch(/NaN|undefined|null|Infinity/);
				}
	});
	test('small, it has no more shapes than a list of them can bear', () => {
		expect(all(flatOf(what, { night: false, small: true })).length).toBeLessThanOrEqual(48);
	});
	test('is decoration on a page', () => {
		const { body } = render(Pic, { props: { what, size: 40 } });
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain('<svg');
	});
});

test('a thing on an island is what the api says, and a home being built is a building', () => {
	expect(whatOf('property', { what: 'villa' })).toBe('villa');
	expect(whatOf('property', { what: 'villa', built: false })).toBe('building');
	expect(whatOf('deposits', {})).toBe('fixed_deposit');
	expect([countryFor('IN'), countryFor('GB'), countryFor(undefined)]).toEqual(['IN', 'UK', 'UK']);
	expect(toneFor('credit_card')).toBe('navy');
});
test('with amounts hidden a picture is told of no gain', () => {
	const thing = { id: 'x', part: 1, up: 0.2, down: 0, gone: 0.5, locked: true, where: 'IN' };
	expect(lookOf(thing, false)).toMatchObject({ up: 0.2, full: 0.5, lock: true, country: 'IN' });
	expect(lookOf(thing, true).up).toBeUndefined();
	expect(lookOf(thing, true).full).toBe(0.5);
});
