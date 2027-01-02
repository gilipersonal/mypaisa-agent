import * as THREE from 'three';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import type { AssetWhat, DebtPicWhat } from '#lib/wealth/what.ts';
import { layout } from '#lib/world/flat/layout.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { MAKERS } from '#lib/world/models.ts';
import { flatOf } from './flat/pictures.ts';
import { BARS } from './gain.ts';
import { wallsUp } from './homes-form.ts';
import Pic from './Pic.svelte';
import { alone, fitOf, sizeOf } from './solid/things.ts';
import { countryFor, debtOf, isWhat, lookOf, toneFor, whatOf, WHATS } from './tone.ts';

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
			alone(S, what, { id: 'one', full: 0.4, up: 0.2, lock: true }).node.traverse((one) => {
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
					const shapes = all(flatOf(what, { country, night, small, id: 'one', full: 0.4, up: 0.2, lock: true }));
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
describe('R1-f405: a word the api adds before this app knows it', () => {
	/* `constructor` is on every object, so a word is looked for among the pictures' own. */
	const WORDS = ['moon_base', 'constructor', ''] as unknown as AssetWhat[];

	test('is the plain picture of its kind on an island, whole in 3D and flat', () => {
		for (const what of WORDS) {
			for (const kind of ['property', 'investments', 'pensions', 'deposits', 'cash'] as const) {
				expect(whatOf(kind, { what })).toBe(whatOf(kind, {}));
				const { all: stood } = layout(kind, [{ id: 'a', part: 1, what }], false);
				expect(stood.map((t) => t.what)).toEqual([whatOf(kind, {})]);
				const { things } = MAKERS[kind](S, { things: [{ id: 'a', part: 1, what }], r: 3, tone: 'c1' });
				expect(things.a?.h).toBeGreaterThan(0);
			}
			expect(whatOf('property', { what, built: false })).toBe('building');
			expect(debtOf(what as unknown as DebtPicWhat)).toBe('other_loan');
		}
		expect(debtOf(undefined)).toBe('other_loan');
		expect(debtOf('bnpl')).toBe('bnpl');
	});
	test('leaves a picture that is handed it bare, and never throws', () => {
		for (const what of WORDS) {
			for (const look of [undefined, { up: 0.2, down: 0.1, full: 0.5, soon: true, lock: true }])
				for (const night of [false, true]) {
					const { body } = render(Pic, { props: { what, size: 40, night, ...(look && { look }) } });
					expect(body).toContain('<svg');
					expect(body).not.toMatch(/<(path|rect|ellipse)/);
				}
			expect(flatOf(what, { night: false, small: true })).toEqual([]);
			expect(toneFor(what)).toBe('stone');
			expect(isWhat(what)).toBe(false);
		}
		expect(WHATS.every(isWhat)).toBe(true);
	});
});

test('R1-f406: an account shows its five bars and a pension its bare sun, and neither says a number it was not told', () => {
	/* What no record sends is not read: an older look that carries it draws the same picture. */
	const more = { n: 2, age: 57 };
	for (const what of ['investment_account', 'workplace_pension', 'sipp', 'nps'] as const) {
		for (const small of [false, true])
			expect(flatOf(what, { night: false, small, ...more })).toEqual(flatOf(what, { night: false, small }));
		const count = (look: object): number => {
			let corners = 0;
			alone(S, what, look).node.traverse((one) => {
				if (one instanceof THREE.Mesh) corners += (one as THREE.Mesh).geometry.getAttribute('position').count;
			});
			return corners;
		};
		expect(count(more)).toBe(count({}));
	}
	expect(BARS).toHaveLength(5);
	expect(lookOf({ id: 'x', part: 1, ...more }, false)).not.toHaveProperty('n');
});

test('R1-f404: a home being built has its walls as far up as its loan is drawn, and none where nobody says', () => {
	const home = { id: 'x', part: 1, built: false, drawn: 0.3238, gone: 0.9 };
	expect(lookOf(home, false).full).toBe(0.3238);
	expect(lookOf({ id: 'x', part: 1, what: 'building', drawn: 0.3238 }, false).full).toBe(0.3238);
	expect(wallsUp(lookOf(home, false))).toBe(0.3238);
	expect(wallsUp(lookOf(home, true))).toBe(0);
	expect(wallsUp(lookOf({ id: 'x', part: 1, built: false, gone: 0.9 }, false))).toBe(0);
});
test('with amounts hidden a picture is told of no gain', () => {
	const thing = { id: 'x', part: 1, up: 0.2, down: 0, gone: 0.5, locked: true, where: 'IN' };
	expect(lookOf(thing, false)).toMatchObject({ up: 0.2, full: 0.5, lock: true, country: 'IN' });
	expect(lookOf(thing, true).up).toBeUndefined();
	expect(lookOf(thing, true).full).toBe(0.5);
});
