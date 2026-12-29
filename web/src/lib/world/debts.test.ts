import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { lookOf, looksOf } from '#lib/components/debts/isle/look.ts';
import type { DebtWhat } from '#lib/components/debts/parts.ts';
import { SAMPLES } from '#lib/components/debts/samples/samples.ts';
import type { PartTone } from '#lib/wealth/records.ts';
import { debtThing, inShade } from './debts.ts';
import type { DebtThingOptions } from './debts.ts';
import { makeStuff } from './stuff.ts';
import type { PaintStep } from './types.ts';

const THINGS: Record<DebtWhat, PartTone> = {
	house: 'c2',
	flats: 'c5',
	frame: 'c5',
	tower: 'c5',
	car: 'c4',
	van: 'c4',
	letter: 'c3',
	door: 'c3',
	phone: 'c1',
	parcel: 'c2',
	raft: 'owed'
};
const ALL = Object.entries(THINGS) as [DebtWhat, PartTone][];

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
	it.each(ALL)('MA-496: %s is light enough to draw ten of, whole, and of the size of all the others', (what, tone) => {
		for (const night of [false, true]) {
			const { node, top } = make({ what, tone }, night);
			const meshes = meshesOf(node);
			expect(meshes.length).toBeLessThanOrEqual(6);
			const corners = meshes.reduce((n, { geometry: g }) => n + (g.index ?? g.getAttribute('position')).count, 0);
			expect(corners / 3).toBeLessThan(3500);
			expect(numbersOf(node).every(Number.isFinite), 'no corner is nowhere').toBe(true);
			const box = new three.Box3().setFromObject(node);
			expect(top).toBeCloseTo(box.max.y, 5);
			expect(top).toBeGreaterThan(2.9);
			expect(top).toBeLessThan(4.5);
			const size = box.getSize(new three.Vector3());
			expect(Math.max(size.x, size.z)).toBeGreaterThan(4.5);
			expect(Math.max(size.x, size.z)).toBeLessThan(6.9);
		}
	});

	it.each(ALL)(
		'MA-496: %s hangs from a point right under its middle, so its chain is still while it turns',
		(what, tone) => {
			const { node, hook } = make({ what, tone });
			expect([hook[0], hook[2]]).toEqual([0, 0]);
			if (what === 'raft') return;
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
		const once = ALL.map(([what, tone]) => numbersOf(make({ what, tone }).node).join());
		const again = ALL.map(([what, tone]) => numbersOf(make({ what, tone }).node).join());
		expect(again).toEqual(once);
		expect(new Set(once).size).toBe(ALL.length);
	});

	it('MA-496: a morning seen through the door or on the phone is as bright by night, and nothing shades it', () => {
		for (const what of ['door', 'phone'] as const) {
			const s = makeStuff(three, true);
			const { node } = debtThing(s, { what, tone: 'c3' });
			const far = meshesOf(node.getObjectByName('far') ?? new three.Object3D());
			expect(far, what).toHaveLength(1);
			expect(far[0]?.material).toBe(s.skins[1]);
			expect([far[0]?.castShadow, far[0]?.receiveShadow]).toEqual([false, false]);
		}
	});

	it('MA-496: everything it is made of is given back with its solids', () => {
		const s = makeStuff(three, false);
		const materials = new Set(
			ALL.flatMap(([what, tone]) => meshesOf(debtThing(s, { what, tone }).node).flatMap(({ material }) => material))
		);
		// whoever frees the paint's own skins has freed every one of them: no thing has a skin of its own
		expect([...materials].every((skin) => (s.skins as readonly unknown[]).includes(skin))).toBe(true);
	});

	it('MA-496: every debt of the household has a thing, by the list and by its own page', () => {
		const debts = SAMPLES.debts.drawn.debts;
		for (const look of looksOf(debts).values()) expect(make(look).top).toBeGreaterThan(2);
		expect(make(lookOf(SAMPLES.mortgage.drawn)).node.name).toBe('house');
		expect(make(lookOf(SAMPLES.card.drawn)).node.name).toBe('raft');
	});
});

describe('the shades of a kind', () => {
	const STEPS: PaintStep[] = ['dark', 'deep', 'base', 'lit', 'pale', 'wash'];

	it('MA-496: the first of a kind is painted as the islands of Home are, step by step', () => {
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of ['c1', 'c2', 'c3', 'c4', 'c5'] as const) {
				const own = inShade(s, tone);
				for (const step of STEPS)
					expect(cssOf(own.paint('c2', step)), `${tone} ${step}`).toBe(cssOf(s.paint(tone, step)));
			}
			// what is no kind's keeps its paint
			expect(cssOf(inShade(s, 'c4', 1).paint('gold'))).toBe(cssOf(s.paint('gold')));
		}
	});

	it('MA-496: each of the first four of a kind has a shade of its own, and the fifth starts again', () => {
		for (const night of [false, true]) {
			const s = makeStuff(three, night);
			for (const tone of ['c1', 'c2', 'c3', 'c4', 'c5'] as const) {
				const shades = [0, 1, 2, 3, 4].map((nth) => cssOf(inShade(s, tone, nth).paint('c2')));
				expect(new Set(shades.slice(0, 4)).size, tone).toBe(4);
				expect(shades[4]).toBe(shades[0]);
			}
		}
	});

	it('MA-496: on a card in its own colour a thing is much paler, and the card on its raft is no kind’s colour', () => {
		const s = makeStuff(three, false);
		for (const tone of ['c1', 'c2', 'c3', 'c4', 'c5', 'owed'] as const) {
			const [own, pale] = [inShade(s, tone).paint('c2'), inShade(s, tone, 0, true).paint('c2')];
			expect(bright(pale), tone).toBeGreaterThan(bright(own) + 0.15);
		}
		const kinds = (['c1', 'c2', 'c3', 'c4', 'c5'] as const).map((tone) => cssOf(s.paint(tone)));
		expect(kinds).not.toContain(cssOf(inShade(s, 'owed').paint('c2')));
		for (const [what, tone] of ALL)
			expect(numbersOf(make({ what, tone, pale: true }).node).every(Number.isFinite)).toBe(true);
	});
});
