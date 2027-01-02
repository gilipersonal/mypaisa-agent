import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { DepositWhat } from '#lib/wealth/what.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import { DEPOSITS } from './deposits.ts';
import { alone } from './things.ts';
import type { ThingLook } from './things.ts';

type Own = keyof typeof DEPOSITS;
const WHATS = Object.keys(DEPOSITS) as Own[];
const [DAY, NIGHT] = [makeStuff(THREE, false), makeStuff(THREE, true)];
/** Too small in a crowd to say how far their term has gone. */
const UNSAID: readonly DepositWhat[] = ['kvp', 'life_policy', 'ulip'];
/** What does not move as it arrives. */
const STILL: readonly DepositWhat[] = ['kvp', 'ppf'];

/** What is drawn: every corner, and what shines by itself at night, as it covers the front. */
function seen(what: Own, look: ThingLook = {}, s = DAY) {
	const corners: number[] = [];
	const box = new THREE.Box3();
	let shining = 0;
	alone(s, what, look).node.traverse((part) => {
		if (!(part instanceof THREE.Mesh)) return;
		const mesh = part as THREE.Mesh;
		const at = mesh.geometry.getAttribute('position');
		corners.push(...at.array);
		box.expandByObject(mesh);
		if (mesh.material !== s.skins[1]) return;
		const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
		for (let i = 0; i < at.count; i += 3) {
			a.fromBufferAttribute(at, i);
			b.fromBufferAttribute(at, i + 1).sub(a);
			c.fromBufferAttribute(at, i + 2).sub(a);
			shining += Math.max(0, b.cross(c).z) / 2;
		}
	});
	const { min, max } = box;
	return { corners, triangles: corners.length / 9, box, wide: max.x - min.x, deep: max.z - min.z, shining };
}

describe.each(WHATS)('MA-503: the solid %s', (what) => {
	it.each([false, true])('closes its gold exactly as far as its term has gone, with fewer corners %s', (plain) => {
		const gold = (full?: number): number => seen(what, { full, plain }, NIGHT).shining;
		expect(gold()).toBe(0);
		expect(gold(0)).toBe(0);
		const whole = gold(1);
		expect(whole).toBeGreaterThan(0);
		for (const full of [0.25, 0.5, 0.75]) expect(gold(full) / whole).toBeCloseTo(full, 1);
		expect(gold(7)).toBe(whole);
	});

	it.each([false, true])('wears a padlock only while it is locked, with fewer corners %s', (plain) => {
		const free = seen(what, { plain }).triangles;
		const locked = seen(what, { plain, lock: true }).triangles;
		if (what === 'ppf') expect(locked).toBe(free);
		else expect(locked).toBeGreaterThan(free);
	});

	it('flies a flag over itself when it pays within the month, in a crowd too', () => {
		for (const look of [{}, { plain: true }, { low: true }]) {
			const [flown, still] = [seen(what, { ...look, soon: true }), seen(what, look)];
			/* The certificate's flag stands on its frame, beside wheat that is higher. */
			expect(flown.box.max.y).toBeGreaterThan(still.box.max.y + (what === 'kvp' ? 0 : 0.3));
		}
		expect(seen(what, { soon: true }, NIGHT).shining).toBeGreaterThan(0);
	});

	it('comes to rest as it is when nobody moves it, and loses no corner on the way', () => {
		const rest = seen(what, { full: 0.6 }).corners;
		expect(seen(what, { full: 0.6, t: 1 }).corners).toEqual(rest);
		for (const plain of [false, true])
			for (const t of [0, 0.5]) {
				const moving = seen(what, { full: 0.6, t, plain }).corners;
				expect(moving.every(Number.isFinite)).toBe(true);
				if (STILL.includes(what)) expect(moving).toEqual(seen(what, { full: 0.6, plain }).corners);
				else expect(moving).not.toEqual(rest);
			}
	});

	it('has a moment of its own only where something moves', () => {
		const { move } = DEPOSITS[what];
		if (STILL.includes(what)) {
			expect(move).toBeUndefined();
			return;
		}
		expect([move?.(0), move?.(1), move?.(2)]).toEqual([0, 1, 1]);
		expect(move?.(0.5)).toBeGreaterThan(0.5);
	});

	it('is made of a few triangles in a crowd, its term still told by its colours', () => {
		const colours = (full?: number): number[] => {
			const found: number[] = [];
			alone(DAY, what, { low: true, full }).node.traverse((part) => {
				if (part instanceof THREE.Mesh)
					found.push(...((part as THREE.Mesh).geometry.getAttribute('color').array as Float32Array));
			});
			return found;
		};
		expect(seen(what, { low: true, full: 0.5 }).triangles).toBeLessThanOrEqual(120);
		if (UNSAID.includes(what)) expect(colours(1)).toEqual(colours());
		else expect(colours(1)).not.toEqual(colours());
	});
});

describe('MA-503: how a deposit arrives', () => {
	it('swings the safe’s door shut on its coins', () => {
		expect(seen('fixed_deposit', { t: 0 }).deep).toBeGreaterThan(seen('fixed_deposit').deep + 0.5);
	});
	it('brings the strongbox’s lid down', () => {
		const tops = [0, 0.3, 1].map((t) => seen('fixed_saver', { t }).box.max.y);
		expect(tops[0]).toBeGreaterThan(tops[1] ?? Infinity);
		expect(tops[1]).toBeGreaterThan(tops[2] ?? Infinity);
	});
	it('lands the calendar’s coins one after another', () => {
		const coins = [0, 0.5, 1].map((t) => seen('mis', { full: 1, t }, NIGHT).shining);
		expect(coins[0]).toBe(0);
		expect((coins[1] ?? 0) / (coins[2] ?? 1)).toBeCloseTo(0.5, 2);
	});
	it.each(['life_policy', 'ulip'] as const)('opens the umbrella of a %s', (what) => {
		expect(seen(what, { t: 0 }).wide).toBeLessThan(seen(what).wide);
	});
	it('opens the passbook’s hoop once it can be reached', () => {
		expect(seen('ppf', { lock: false }).corners).not.toEqual(seen('ppf', { lock: true }).corners);
	});
});
