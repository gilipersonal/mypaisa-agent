import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Look } from '../types.ts';
import { CASH } from './cash.ts';
import { alone, sizeOf, type ThingLook } from './things.ts';

type Cash = keyof typeof CASH;
const KINDS = Object.keys(CASH) as Cash[];
const DAY = makeStuff(THREE, false);
const NIGHT = makeStuff(THREE, true);

interface Corner {
	x: number;
	y: number;
	z: number;
	colour: string;
	red: number;
}
/** Every corner of a picture as it stands, with its colour. */
function corners(what: Cash, look: ThingLook = {}, s = DAY): Corner[] {
	const found: Corner[] = [];
	alone(s, what, look).node.traverse((part) => {
		if (!(part instanceof THREE.Mesh)) return;
		const { geometry } = part as THREE.Mesh;
		const [at, colour] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
		for (let i = 0; i < at.count; i++)
			found.push({
				x: at.getX(i),
				y: at.getY(i),
				z: at.getZ(i),
				red: colour.getX(i),
				colour: new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHexString()
			});
	});
	return found;
}
const gold = DAY.paint('gold').getHexString();
const highest = (list: readonly Corner[]): number => Math.max(...list.map(({ y }) => y));
/** How high the coin over a branch's door is: a corner's dome has a gold knob of its own, far to the left. */
const coinOf = (look: Look): number =>
	highest(corners('savings_account', look).filter(({ x, colour }) => x > -0.4 && colour === gold));
const said = (what: Cash, look?: ThingLook, s = DAY): string => JSON.stringify(corners(what, look, s));

describe('MA-503: a savings account is a bank branch', () => {
	test('has a front of its own for each form, whole, plain and in a crowd', () => {
		for (const how of [{}, { plain: true }, { low: true }, { low: true, plain: true }]) {
			const fronts = ['temple', 'wing', 'corner'].map((form) => said('savings_account', { form, ...how }));
			/* The simplest of two hundred is narrower beside a wing or a corner, and no more. */
			expect(new Set(fronts).size).toBe('low' in how && 'plain' in how ? 2 : 3);
		}
	});
	test('takes its front from its record, the temple with none or a form it does not know', () => {
		const temple = said('savings_account', { form: 'temple' });
		expect(said('savings_account')).toBe(temple);
		expect(said('savings_account', { form: 'castle' })).toBe(temple);
		const ids = Array.from({ length: 12 }, (_, i) => `made-up-${String(i)}`);
		expect(new Set(ids.map((id) => said('savings_account', { id }))).size).toBe(3);
	});
	test.each(['temple', 'corner'])('drops its coin into place over the door: %s', (form) => {
		const [start, middle, end] = [0, 0.5, 1].map((t) => coinOf({ form, t }));
		expect(start).toBeGreaterThan(middle ?? Infinity);
		expect(middle).toBeGreaterThan(end ?? Infinity);
		expect(coinOf({ form })).toBe(end);
	});
	test('lights its windows at night, the cash machine too', () => {
		const lit = (look: ThingLook) => {
			const glow = alone(NIGHT, 'savings_account', look).node.children.find(
				(part) => part instanceof THREE.Mesh && part.material === NIGHT.skins[1]
			);
			return glow instanceof THREE.Mesh;
		};
		for (const form of ['temple', 'wing', 'corner']) expect(lit({ form })).toBe(true);
		expect(lit({ low: true })).toBe(true);
	});
});

describe('MA-503: cash is an open wallet', () => {
	test('slides its notes up out of it', () => {
		const [start, middle, end] = [0, 0.5, 1].map((t) => highest(corners('cash', { t })));
		expect(start).toBeLessThan(middle ?? 0);
		expect(middle).toBeLessThan(end ?? 0);
	});
});

describe('MA-503: a deposit on a rented home is a key on its tag', () => {
	test('has a padlock while it cannot be had back, and only then', () => {
		const beside = (look: Look) => corners('rent_deposit', look).filter(({ z }) => z > 0.45).length;
		expect(beside({ lock: true })).toBeGreaterThan(0);
		expect(beside({ lock: false })).toBe(0);
		expect(beside({})).toBe(0);
	});
	test('swings its tag and brings it to rest', () => {
		expect(said('rent_deposit', { t: 0.15 })).not.toBe(said('rent_deposit', { t: 1 }));
		expect(said('rent_deposit')).toBe(said('rent_deposit', { t: 1 }));
	});
	test('keeps its gold bright at night', () => {
		const brightest = (s: typeof DAY): number => Math.max(...corners('rent_deposit', {}, s).map(({ red }) => red));
		expect(brightest(NIGHT)).toBeGreaterThan(brightest(DAY));
	});
});

describe.each(KINDS)('MA-503: the picture of a %s', (what) => {
	test('says which money it is in', () => {
		expect(said(what, { country: 'IN' })).not.toBe(said(what, { country: 'UK' }));
	});
	test('has fewer corners the less of it is asked for', () => {
		const count = (look: ThingLook): number => corners(what, look).length;
		expect(count({ plain: true })).toBeLessThan(count({}));
		expect(count({ low: true })).toBeLessThan(count({ plain: true }));
		expect(sizeOf(DAY, what, { low: true }).triangles).toBeLessThan(120);
	});
	test('reads its own moment, never before its start or after its end', () => {
		const { move } = CASH[what];
		expect([-1, 0, 0.5, 1, 2].map((t) => move?.(t))).toEqual([0, 0, 0.5, 1, 1]);
	});
});
