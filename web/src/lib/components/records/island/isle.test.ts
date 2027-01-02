import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Box } from '#lib/world/types.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { restLook, seen, WHOLE, type Look } from '../../through/camera.ts';
import type { Pose, Put, SolidBody } from '../../through/types.ts';
import { groundOf, padOf, type Way } from '../through/room.ts';
import { dropped, faded } from './flat/thing.ts';
import { islandOf, type Island } from './isle.ts';
import { balances, deposit, otherAmounts, payouts, single, TIMES } from './testing.ts';

const WHATS = Object.keys(TIMES) as AssetWhat[];
const at = (pos: number, more: Partial<Pose> = {}): Pose => ({
	pos,
	sway: 0.02,
	free: 0,
	spin: 0,
	hidden: 0,
	night: false,
	lit: () => 0,
	...more
});
const LOOK: Look = { x: 0, y: 1, z: 0, side: 0, up: 0.28, far: 35, lens: 1800, cx: 300, cy: 200 };
const put: Put = (v) => seen(v, LOOK);
const lit = (one: string) => (key: string) => (key === one ? 1 : -1);

const isle = (what: AssetWhat, more: Partial<Parameters<typeof islandOf>[0]> = {}): Island =>
	islandOf({ what, id: 'a', where: 'GB', time: TIMES[what](), ...more });
const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);
const partsOf = (shapes: readonly Shape[]): Set<unknown> => new Set(all(shapes).map((s) => s.at['data-part']));

function meshesOf(body: SolidBody): THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] {
	const out: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
	for (const group of [body.still, body.ground, ...(body.fixed ? [body.fixed] : [])])
		group.traverseVisible((one) => {
			if (one instanceof THREE.Mesh) out.push(one as THREE.Mesh<THREE.BufferGeometry, THREE.Material>);
		});
	return out;
}
const cornersOf = (body: SolidBody): number =>
	meshesOf(body).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count, 0);

describe.each(WHATS)('MA-501: the island of a %s', (what) => {
	const subject = isle(what);
	const places = [0, subject.dial.now, subject.dial.last - 0.3, subject.dial.last].filter((pos) => pos >= 0);

	test('MA-501: has every date of its record on the rim, and opens at today’s', () => {
		const time = TIMES[what]();
		expect(subject.stops.map(({ id }) => id)).toEqual(time.stops.map(({ id }) => id));
		expect(subject.stops.map((stop) => stop.at)).toEqual(time.stops.map((_, i) => i));
		expect(subject.dial).toMatchObject({ now: time.here, last: time.stops.length - 1, rest: 'stops' });
		expect(subject.hour?.(subject.dial.now)).toBeCloseTo(0.12, 9);
	});
	test('MA-501: stands in 3D, by day and by night, with no corner lost, within what the camera holds', () => {
		for (const night of [false, true]) {
			const body = subject.solid(makeStuff(THREE, night));
			for (const pos of places) body.move(at(pos));
			for (const { geometry } of meshesOf(body))
				expect((geometry.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true);
			expect(cornersOf(body) / 3).toBeLessThan(90_000);
			body.move(at(subject.dial.now));
			body.still.updateMatrixWorld(true);
			const shown = meshesOf(body).filter(({ material }) => !material.clippingPlanes);
			const top = Math.max(...shown.map((mesh) => new THREE.Box3().setFromObject(mesh, true).max.y));
			expect(top).toBeLessThan(subject.bounds.top + 1);
			expect(Boolean(body.fixed)).toBe(subject.dial.last > 0);
			expect(() => body.free?.()).not.toThrow();
		}
	});
	test('MA-501: is drawn on paper, by day and by night, hidden too, with no number lost', () => {
		for (const night of [false, true]) {
			const body = subject.flat(night);
			for (const pos of places)
				for (const hidden of [0, 1]) {
					const shapes = all(body.draw(at(pos, { hidden, night }), put));
					expect(shapes.length).toBeGreaterThan(60);
					expect(JSON.stringify(shapes)).not.toMatch(/NaN|undefined|null|Infinity/);
				}
		}
	});
	test('MA-501: one date alone is a still island, and its thing arrives', () => {
		const still = isle(what, { time: single() });
		expect(still.dial.last).toBe(0);
		const body = still.solid(makeStuff(THREE, false));
		for (const come of [0, 0.5, 1]) body.move(at(0, { come }));
		expect(body.fixed).toBeUndefined();
		expect(still.flat(false).draw(at(0, { come: 0.3 }), put).length).toBeGreaterThan(40);
	});
});

/** An asset's page on a laptop, a small one, a tablet, a phone and a small phone, as it was measured on each: how large its
 * picture is, and the box of the words over it or beside it. */
const ROOMS: readonly (readonly [way: Way, w: number, h: number, words: Box])[] = [
	['beside', 1116, 580, { l: 630, t: 20, r: 1082, b: 468 }],
	['beside', 868, 580, { l: 469, t: 20, r: 834, b: 473 }],
	['beside', 772, 580, { l: 414, t: 20, r: 738, b: 463 }],
	['phone', 390, 509, { l: 16, t: 10, r: 374, b: 158 }],
	['phone', 320, 340, { l: 16, t: 10, r: 304, b: 87 }]
];

describe.each(WHATS)('MA-501 QA2-a2: the island of a %s, with amounts hidden', (what) => {
	const time = TIMES[what]();
	const places = [...time.stops.keys()];
	const asHidden = (of = time): Island => isle(what, { time: of, hidden: () => true });
	const pose = (pos: number): Pose => at(pos, { hidden: 1 });
	/** Where everything of it is seen in each of the rooms, in px: the box round it. */
	const boxes = (subject: Island, points: readonly THREE.Vector3[]) =>
		ROOMS.map(([way, width, h, words]) => {
			const ground = groundOf(way, time.stops.length === 1, true);
			const pad = { ...WHOLE, ...padOf({ way, width, ground, words }) };
			const look = restLook(subject.bounds, { w: width, h }, pad);
			const on = points.map(({ x, y, z }) => seen([x, y, z], look));
			const round = (n: number): number => Math.round(n * 100) / 100;
			return {
				l: round(Math.min(...on.map((p) => p.x))),
				t: round(Math.min(...on.map((p) => p.y))),
				r: round(Math.max(...on.map((p) => p.x))),
				b: round(Math.max(...on.map((p) => p.y)))
			};
		});
	/** Every corner of what stands there in 3D. */
	const corners = (subject: Island, pos: number): THREE.Vector3[] => {
		const body = subject.solid(makeStuff(THREE, false));
		body.move(pose(pos));
		const out = meshesOf(body).flatMap((mesh) => {
			mesh.updateWorldMatrix(true, false);
			const all = mesh.geometry.getAttribute('position');
			return Array.from({ length: all.count }, (_, i) =>
				new THREE.Vector3().fromBufferAttribute(all, i).applyMatrix4(mesh.matrixWorld)
			);
		});
		body.free?.();
		return out;
	};

	test('MA-501 QA2-a2: stands in one place and is of one size whatever its amounts are, in 3D and flat', () => {
		const was = asHidden();
		const keys = ['value', 'owed', 'own', 'in', 'put', 'grew', 'gain', 'interest', 'paid', 'due', 'end', 'unlock'];
		for (const by of [0.004, 0.3, 0.97]) {
			const is = asHidden(otherAmounts(time, by));
			expect(is.bounds).toEqual(was.bounds);
			for (const pos of places) {
				for (const key of [...keys, ...time.stops.map(({ id }) => id)])
					expect(is.anchor(key, pose(pos)), `${key} at ${String(pos)}`).toEqual(was.anchor(key, pose(pos)));
			}
			for (const pos of [0, time.here, time.stops.length - 1]) {
				expect(boxes(is, corners(is, pos)), `3D at ${String(pos)}`).toEqual(boxes(was, corners(was, pos)));
				const drawn = (subject: Island) =>
					JSON.stringify(subject.flat(false).draw(pose(pos), put)).replace(/isle-cut\d+/g, 'cut');
				expect(drawn(is) === drawn(was), `flat at ${String(pos)}`).toBe(true);
			}
		}
	});
	test('MA-501 QA2-a2: stands whole, and clear of the words over it', () => {
		const subject = asHidden(otherAmounts(time, 0.004));
		const all = boxes(subject, corners(subject, time.here));
		ROOMS.forEach(([way, w, h, words], i) => {
			const box = all[i];
			if (!box) throw new Error('not every room was looked at');
			const clear = way === 'phone' ? { t: words.b, r: w } : { t: 0, r: words.l };
			const ground = groundOf(way, time.stops.length === 1, true);
			expect(box.t, `the top in ${String(w)}`).toBeGreaterThan(clear.t);
			expect(box.r, `the right in ${String(w)}`).toBeLessThan(clear.r);
			expect(box.l, `the left in ${String(w)}`).toBeGreaterThan(0);
			// the tip of the rock may reach into the hills, never to the dates
			expect(box.b, `the foot in ${String(w)}`).toBeLessThan(h - ground + 14);
		});
	});
});

describe('MA-501: the parts of an island', () => {
	test('MA-501: an investment account is the briefcase, never the market hall', () => {
		const shapes = isle('investment_account').flat(false).draw(at(6), put);
		const hall = isle('investment_account', { form: 'market' as never });
		expect(all(shapes).length).toBeGreaterThan(100);
		expect(JSON.stringify(all(hall.flat(false).draw(at(6), put)).length)).toBe(JSON.stringify(all(shapes).length));
	});
	test('MA-501: a pressed part answers in the record’s own name, in 3D and on paper', () => {
		const house = isle('house');
		const body = house.solid(makeStuff(THREE, false));
		body.move(at(2));
		const solid = new Set(meshesOf(body).map((mesh) => house.partOf(mesh)));
		expect(solid).toEqual(new Set([null, 'value', 'owed', 'own']));
		expect(partsOf(house.flat(false).draw(at(2), put))).toEqual(new Set([undefined, 'whole', 'owed', 'own']));
		expect(house.partOf({ userData: { part: 'whole' } })).toBe('value');
		expect(house.partOf({ userData: {} })).toBeNull();
		expect(house.partOf({ userData: null })).toBeNull();
		expect(house.partOf(null)).toBeNull();
		expect(house.partOf('word')).toBeNull();
	});
	test('MA-501: a pressed mark is its place, and nothing else is one', () => {
		const house = isle('house');
		expect(house.placeOf?.({ userData: { place: '2' } }, at(0))).toBe(2);
		expect(house.placeOf?.({ userData: { place: 0 } }, at(0))).toBe(0);
		expect(house.placeOf?.({ userData: { part: 'own' } }, at(0))).toBeNull();
		const marks = house
			.flat(false)
			.draw(at(0), put)
			.map((s) => s.at['data-place']);
		expect(marks.filter((place) => place !== undefined).sort()).toEqual([0, 1, 2]);
	});
	test('MA-501: a coin answers by the day it came', () => {
		const shapes = isle('fixed_deposit').flat(false).draw(at(4), put);
		expect([...partsOf(shapes)]).toEqual(expect.arrayContaining(['in', 'step:1', 'step:4', 'end']));
		expect(isle('fixed_deposit').partOf({ userData: { part: 'step:1' } })).toBe('step:1');
	});
	test('MA-501: the part that is picked keeps its colour and the rest step back', () => {
		for (const what of ['house', 'fixed_deposit'] as const) {
			const key = what === 'house' ? 'owed' : 'in';
			const pose = at(isle(what).dial.now, { lit: lit(key) });
			const body = isle(what).solid(makeStuff(THREE, false));
			body.move(pose);
			const shade = (part: string | undefined): number => {
				const mesh = meshesOf(body).find(({ userData }) => userData.part === part);
				return (mesh?.material as THREE.MeshLambertMaterial).color.r;
			};
			expect(shade(key)).toBe(1);
			expect(shade(undefined)).toBeLessThan(0.7);
			const paper = isle(what).flat(true);
			expect(JSON.stringify(paper.draw(pose, put))).not.toBe(
				JSON.stringify(paper.draw({ ...pose, lit: () => 0 }, put))
			);
		}
		expect(
			faded([{ tag: 'path', at: { fill: 'none', stroke: '#000000' }, kids: [] }], '#ffffff', 1)[0]?.at
		).toMatchObject({
			fill: 'none',
			stroke: expect.not.stringContaining('#000000') as string
		});
	});
	test('MA-501: a try moves the same island, and null puts it back', () => {
		const house = isle('house', { tried: { size: 1.3, line: 0.2 } });
		const body = house.flat(false);
		const tried = JSON.stringify(body.draw(at(2), put));
		house.try(null);
		const back = JSON.stringify(body.draw(at(2), put));
		expect(back).not.toBe(tried);
		expect(house.anchor('owed', at(2))?.at).toEqual(isle('house').anchor('owed', at(2))?.at);
	});
	test('MA-501: more dates than a rim can hold: only those round the front are drawn, and each of them is', () => {
		for (const [what, time] of [
			['mutual_fund', balances('value', 60)],
			['investment_account', balances('balance', 60, 90)],
			['fixed_deposit', deposit(60, 30)],
			['mis', payouts(41, 20)]
		] as const) {
			const crowd = isle(what, { time });
			const count = (shapes: readonly Shape[]) => shapes.filter((s) => s.at['data-place'] !== undefined).length;
			expect(crowd.stops).toHaveLength(time.stops.length);
			const shown = count(crowd.flat(false).draw(at(30), put));
			expect(shown).toBeGreaterThan(18);
			expect(shown).toBeLessThan(26);
			const body = crowd.solid(makeStuff(THREE, false));
			body.move(at(30));
			const marks = body.ground.children.filter((one) => one.visible && one.userData.place !== undefined);
			expect(marks).toHaveLength(shown);
		}
	});
	test('MA-501: a picture with the same look is not built again, and one with another frees the last', () => {
		const body = isle('mutual_fund').solid(makeStuff(THREE, false));
		body.move(at(3));
		const free = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
		body.move(at(3.0001));
		expect(free).not.toHaveBeenCalled();
		body.move(at(9));
		expect(free).toHaveBeenCalled();
		free.mockRestore();
	});
	test('MA-501: on paper the coin comes down over the door of the bank, and the safe opens', () => {
		const bank = isle('savings_account').flat(false);
		const moving = (pose: Pose): number =>
			all(bank.draw(pose, put)).filter((s) => String(s.at.transform ?? '').startsWith('translate(0 -')).length;
		expect(moving(at(0, { come: 0.2 }))).toBe(1);
		expect(moving(at(0))).toBe(0);
		expect([dropped(0), dropped(0.62)]).toEqual([-62, -0]);
		expect(Math.abs(dropped(1))).toBeLessThan(1e-9);
		const safe = isle('fixed_deposit').flat(false);
		const count = (pos: number) => all(safe.draw(at(pos), put)).length;
		expect(count(8)).toBeGreaterThan(count(7) + 20);
		for (const pos of [7.5, 7.7, 7.75, 7.8]) expect(count(pos)).toBeGreaterThan(0);
	});
	test('MA-501: a dial gone through from end to end keeps no more pictures than it needs', () => {
		const fund = isle('mutual_fund', { time: balances('value', 30) }).flat(false);
		for (let pos = 0; pos < 29; pos += 0.1) fund.draw(at(pos), put);
		expect(fund.draw(at(29), put).length).toBeGreaterThan(60);
	});
});
