import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { InvestmentWhat } from '#lib/wealth/what.ts';
import { investments } from './investments.ts';
import { makeStuff } from './stuff.ts';
import { frontOf, unevenness } from './testing.ts';
import type { KindModel, WorldThing } from './types.ts';

const R = 3;
const DAY = makeStuff(THREE, false);
const NIGHT = makeStuff(THREE, true);
const build = (things: WorldThing[], o: { night?: boolean; hidden?: boolean } = {}): KindModel =>
	investments(o.night ? NIGHT : DAY, { things, r: R, tone: 'c4', hidden: o.hidden ?? false });
const plant = (thing: Omit<WorldThing, 'id'>, night = false) => build([{ id: 'a', ...thing }], { night }).things.a;

const KINDS: readonly InvestmentWhat[] = ['share', 'mutual_fund', 'oeic', 'etf', 'commodity', 'investment_account'];
const crowd = (count: number, more: Partial<WorldThing> = {}, falls = 0.95): WorldThing[] =>
	Array.from({ length: count }, (_, i) => ({ id: `t${String(i)}`, part: falls ** i, ...more }));

function meshesOf(node: THREE.Object3D): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	node.traverse((part) => {
		if (part instanceof THREE.Mesh) found.push(part as THREE.Mesh);
	});
	return found;
}
const triangles = (node: THREE.Object3D): number =>
	meshesOf(node).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);

/** Where the green of a tower begins, as a height; null when there is none. */
function greenFrom(thing: Omit<WorldThing, 'id'>, night = false): number | null {
	const tower = plant(thing, night);
	const heights = meshesOf(tower?.node ?? new THREE.Group()).flatMap(({ geometry }) => {
		const [at, colour] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
		return (
			Array.from({ length: at.count }, (_, i) => i)
				.filter((i) => colour.getY(i) > colour.getX(i) * 1.05 && colour.getY(i) > colour.getZ(i) * 1.05)
				.map((i) => at.getY(i))
				/* The arrow on its price board is green too, and low. */
				.filter((y) => y > (tower?.h ?? 0) * 0.45)
		);
	});
	return heights.length ? Math.min(...heights) : null;
}

describe('MA-503: the quarter', () => {
	it.each([false, true])('greens exactly the part of the tower that rose, night %s', (night) => {
		const [a, b, c] = [0.1, 0.2, 0.3].map((up) => greenFrom({ part: 1, up }, night));
		if (!a || !b || !c) throw new Error('No green on the tower.');
		expect((a - c) / (a - b)).toBeCloseTo(2, 5);
		expect(greenFrom({ part: 1, up: 0, down: 0.2 }, night)).toBeNull();
		expect(greenFrom({ part: 1 }, night)).toBeNull();
	});

	it('stands a bare frame over it as high as what it fell by', () => {
		const [still, half, whole] = [0, 0.5, 1].map((down) => plant({ part: 1, up: 0, down })?.h ?? 0);
		if (still === undefined || half === undefined || whole === undefined) throw new Error('No tower.');
		expect(half).toBeGreaterThan(still);
		expect((half - still) / (whole - still)).toBeCloseTo(0.5, 5);
	});

	it('draws one that is worth nothing as a bare frame, the smallest there', () => {
		const bare = plant({ part: 0, up: 0, down: 0 });
		const whole = plant({ part: 1, up: 0, down: 0 });
		expect(bare?.h).toBeGreaterThan(0);
		expect(bare?.r).toBeLessThan(whole?.r ?? 0);
		expect(triangles(bare?.node ?? new THREE.Group())).not.toBe(triangles(whole?.node ?? new THREE.Group()));
	});

	it('stands the largest at the head of the walk, behind all the others', () => {
		const [first, ...rest] = Object.values(build(crowd(12, {}, 0.8)).things);
		expect(first?.at[0]).toBe(0);
		for (const thing of rest.slice(2)) expect(thing.at[2]).toBeGreaterThan(first?.at[2] ?? 0);
	});

	it('covers an area true to the amount from the front, whatever a thing is', () => {
		const things = KINDS.map((what, i): WorldThing => ({ id: what, what, part: 1 - i * 0.15 }));
		expect(unevenness(things, build(things).things)).toBeLessThan(1.06);
	});

	it.each(KINDS)('R1-f403: and a %s covers as much whether it is whole, plain or cut down', (what) => {
		/* The first 14 of a street are whole or plain and the rest cut down, and so is one that comes out very small. */
		for (const things of [
			crowd(18, { part: 1, what }),
			crowd(18, { what }, 0.8),
			crowd(36, { what }, 0.97),
			crowd(11, { what }, 0.58)
		])
			expect(unevenness(things, build(things).things)).toBeLessThan(1.09);
	});

	it('builds one that comes out very small with fewer parts, however early its turn', () => {
		const parts = (part: number): number =>
			triangles(
				build([
					{ id: 'great', part: 1 },
					{ id: 'less', part }
				]).things.less?.node ?? new THREE.Group()
			);
		expect(parts(0.004)).toBeLessThan(parts(0.5) / 3);
	});

	it.each(KINDS)('R1-f401: one %s that fell is as large as an equal one that rose, its frame over it', (what) => {
		const things = [{ up: 0.3 }, { down: 0.3 }, { down: 1 }].map((way, i) => ({
			id: String(i),
			what,
			form: 'step',
			part: 1,
			...way
		}));
		const made = Object.values(build(things).things);
		const [rose = 0, ...fell] = made.map(({ node }) => frontOf(node));
		for (const one of fell) expect(one / rose).toBeGreaterThan(0.93);
		if (what !== 'share') expect(new Set(made.map(({ r }) => r.toFixed(6))).size).toBe(1);
	});

	it('builds silver as silver, and no two towers side by side alike', () => {
		const colours = (form?: string): number[] =>
			meshesOf(
				build([{ id: 'a', what: 'commodity', part: 1, ...(form ? { form } : {}) }]).things.a?.node ?? new THREE.Group()
			).flatMap(({ geometry }) => [...geometry.getAttribute('color').array]);
		expect(colours('silver')).not.toEqual(colours());
		const towers = Object.values(build(crowd(5, { up: 0.1 })).things).map(({ node }) =>
			triangles(node ?? new THREE.Group())
		);
		expect(new Set(towers).size).toBe(5);
	});

	it('says no gain while amounts are hidden, and draws the ones in front whole', () => {
		const told = build(crowd(20, { part: 1, up: 0.3 }), { hidden: true });
		expect(triangles(told.node)).toBe(triangles(build(crowd(20, { part: 1 }), { hidden: true }).node));
		const [back, front] = ['t0', 't15'].map((id) => triangles(told.things[id]?.node ?? new THREE.Group()));
		expect(front).toBeGreaterThan(back ?? 0);
	});

	it('keeps the headroom its island is framed by, however low it is built, and draws nothing there', () => {
		const top = (model: KindModel): number => new THREE.Box3().setFromObject(model.node).max.y;
		expect(top(build([]))).toBeCloseTo(top(build(crowd(200))), 5);
		expect(top(build(crowd(200, { part: 1 }), { hidden: true }))).toBeLessThan(top(build([])));
		const room = build([]).node.getObjectByName('room');
		expect(room).toBeDefined();
		expect(room instanceof THREE.Mesh).toBe(false);
	});

	it.each([41, 60, 200])('stays as light for %i as for thirty', (count) => {
		for (const how of [{ up: 0.3 }, { down: 0.3 }, {}])
			for (const night of [false, true]) {
				const { node } = build(crowd(count, how), { night });
				expect(triangles(node)).toBeLessThan(14_000);
				expect(meshesOf(node).length).toBeLessThanOrEqual(56);
			}
	});
});
