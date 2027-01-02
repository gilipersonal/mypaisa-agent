import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { EVERY, lookOn } from '#lib/components/debts/isle/every.ts';
import { lookOf, looksOf } from '#lib/components/debts/isle/look.ts';
import { SAMPLES } from '#lib/components/debts/samples/samples.ts';
import type { Shade } from './debt-shades.ts';
import { debtThing, inShade } from './debts.ts';
import type { DebtThingOptions } from './debts.ts';
import { makeStuff } from './stuff.ts';
import type { PaintStep, Stuff } from './types.ts';

const make = (o: DebtThingOptions, night = false) => debtThing(makeStuff(three, night), o);
function meshesOf(node: three.Object3D): three.Mesh[] {
	const all: three.Mesh[] = [];
	node.traverse((one) => {
		if (one instanceof three.Mesh) all.push(one as three.Mesh);
	});
	return all;
}
/** Every corner and every colour, one after the other. */
const numbersOf = (node: three.Object3D): number[] =>
	meshesOf(node).flatMap(({ geometry }) =>
		Object.values(geometry.attributes).flatMap((a) => [...(a as three.BufferAttribute).array])
	);
const cssOf = (colour: three.Color): string => `#${colour.getHexString()}`;
const bright = ({ r, g, b }: three.Color): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe('the ten things and the raft', () => {
	it.each(EVERY)(
		'MA-503: $what ($nth) is light enough to draw ten of, whole, and of the size of all the others',
		(look) => {
			for (const night of [false, true]) {
				const { node, top } = make(look, night);
				const meshes = meshesOf(node);
				expect(meshes.length).toBeLessThanOrEqual(6);
				const corners = meshes.reduce((n, { geometry: g }) => n + (g.index ?? g.getAttribute('position')).count, 0);
				expect(corners / 3).toBeLessThan(4600);
				expect(numbersOf(node).every(Number.isFinite), 'no corner is nowhere').toBe(true);
				const box = new three.Box3().setFromObject(node);
				expect(top).toBeCloseTo(box.max.y, 5);
				expect(top).toBeGreaterThan(2.9);
				expect(top).toBeLessThan(4.5);
				const size = box.getSize(new three.Vector3());
				expect(Math.max(size.x, size.z)).toBeGreaterThan(4.5);
				expect(Math.max(size.x, size.z)).toBeLessThan(6.9);
			}
		}
	);

	it.each(EVERY)(
		'MA-496: $what ($nth) hangs from a point right under its middle, so its chain is still while it turns',
		(look) => {
			const { node, hook } = make(look);
			expect([hook[0], hook[2]]).toEqual([0, 0]);
			if (look.what === 'credit_card') return;
			const root = numbersOf(node);
			const near = meshesOf(node).some(({ geometry }) => {
				const at = geometry.getAttribute('position');
				return Array.from({ length: at.count }, (_, i) =>
					Math.hypot(at.getX(i), at.getY(i) - hook[1], at.getZ(i))
				).some((far) => far < 0.06);
			});
			expect(root.length).toBeGreaterThan(0);
			expect(near, 'the root of the rock is there').toBe(true);
		}
	);

	it('MA-496: the same look is the same thing, to the last leaf, and every other one is another', () => {
		const once = EVERY.map((look) => numbersOf(make(look).node).join());
		const again = EVERY.map((look) => numbersOf(make(look).node).join());
		expect(again).toEqual(once);
		expect(new Set(once).size).toBe(EVERY.length);
	});

	it('MA-503: the home that was bought stands there, in its own country, and a loan is written in its own money', () => {
		const numbers = (o: DebtThingOptions) => numbersOf(make(o).node).join();
		const house = lookOn('house');
		expect(numbers({ ...house, where: 'GB', form: 'house' })).toBe(numbers(house));
		expect(numbers({ ...house, where: 'IN', form: 'house' })).not.toBe(numbers(house));
		expect(numbers({ ...house, form: 'flat' })).not.toBe(numbers(house));
		const letter = lookOn('letter');
		expect(numbers({ ...letter, where: 'IN' })).not.toBe(numbers(letter));
	});

	it('MA-496: everything it is made of is given back with its solids', () => {
		const s = makeStuff(three, false);
		const materials = new Set(
			EVERY.flatMap((look) => meshesOf(debtThing(s, look).node).flatMap(({ material }) => material))
		);
		// whoever frees the paint's own skins has freed every one of them: no thing has a skin of its own
		expect([...materials].every((skin) => (s.skins as readonly unknown[]).includes(skin))).toBe(true);
	});

	it('MA-496: every debt of the household has a thing, by the list and by its own page', () => {
		const debts = SAMPLES.debts.drawn.debts;
		for (const look of looksOf(debts).values()) expect(make(look).top).toBeGreaterThan(2);
		expect(make(lookOf(SAMPLES.mortgage.drawn)).node.name).toBe('mortgage');
		expect(make(lookOf(SAMPLES.card.drawn)).node.name).toBe('credit_card');
	});
});

describe('the shades of a kind', () => {
	const STEPS: PaintStep[] = ['dark', 'deep', 'base', 'lit', 'pale', 'wash'];
	const TONES = ['c1', 'c2', 'c3', 'c4', 'c5'] as const;
	const painted = (s: Stuff, shade: Shade, step?: PaintStep): three.Color => {
		const { own, slot } = inShade(s, shade);
		return own.paint(slot, step);
	};

	it('MA-496: the first of a kind is painted as the islands of Home are, step by step', () => {
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of TONES)
				for (const step of STEPS)
					expect(cssOf(painted(s, { tone }, step)), `${tone} ${step}`).toBe(cssOf(s.paint(tone, step)));
			// what is no kind's keeps its paint
			expect(cssOf(inShade(s, { tone: 'c4', nth: 1 }).own.paint('gold'))).toBe(cssOf(s.paint('gold')));
		}
	});

	it('MA-496: each of the first four of a kind has a shade of its own, and the fifth starts again', () => {
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of TONES) {
				const shades = [0, 1, 2, 3, 4].map((nth) => cssOf(painted(s, { tone, nth })));
				expect(new Set(shades.slice(0, 4)).size, tone).toBe(4);
				expect(shades[4]).toBe(shades[0]);
			}
		}
	});

	it('MA-496: on a card in its own colour a thing is much paler, and the card on its raft is no kind’s colour', () => {
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of [...TONES, 'owed'] as const)
				expect(bright(painted(s, { tone, pale: true })), tone).toBeGreaterThan(bright(painted(s, { tone })) + 0.15);
			const kinds = TONES.map((tone) => cssOf(s.paint(tone)));
			expect(kinds).not.toContain(cssOf(painted(s, { tone: 'owed' })));
		}
		for (const look of EVERY) expect(numbersOf(make({ ...look, pale: true }).node).every(Number.isFinite)).toBe(true);
	});
});
