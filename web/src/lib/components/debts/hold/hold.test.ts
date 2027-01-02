import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Stuff } from '#lib/world/types.ts';
import { liftOf } from '../../through/size.ts';
import type { Pose, SolidBody } from '../../through/types.ts';
import { coiled, coilLink, fallen, LINKS, tagOff } from './falls.ts';
import { heightsOf } from './heights.ts';
import { HOLD_PARTS } from './parts.ts';
import { holdOf } from './subject.ts';
import { allOf, cardOf, DEBTS, ink, pageOf, partsOf, poseAt, put } from './testing.ts';

const SHOWN = { hidden: false };
const ALL: Record<string, DebtDrawn> = { ...DEBTS, card: cardOf('part'), unread: cardOf('no_statement') };

/** What of a body is seen, by the part its meshes say they are. */
function seenOf(body: SolidBody): Map<unknown, THREE.Mesh[]> {
	const seen = new Map<unknown, THREE.Mesh[]>();
	for (const group of [body.still, body.ground, body.fixed])
		group?.traverseVisible((one) => {
			if (!(one instanceof THREE.Mesh)) return;
			const mesh = one as THREE.Mesh;
			const part: unknown = mesh.userData.part;
			seen.set(part, [...(seen.get(part) ?? []), mesh]);
		});
	return seen;
}
const skinsOf = (meshes: readonly THREE.Mesh[] = []): THREE.Material[] => meshes.flatMap(({ material }) => material);
const solid = (d: DebtDrawn, night = false): ReturnType<typeof solidIn> => solidIn(makeStuff(THREE, night), d);
function solidIn(s: Stuff, d: DebtDrawn): { body: SolidBody; at: (pose: Pose) => Map<unknown, THREE.Mesh[]> } {
	const body = holdOf(d, SHOWN).solid(s);
	return {
		body,
		at(pose) {
			body.move(pose);
			return seenOf(body);
		}
	};
}
const freeAt = (pos: number): Pose => poseAt(pos, { free: 1 });

describe('the island in 3D', () => {
	it.each(Object.entries(ALL))('MA-505: %s stands, by day and by night, and every mesh says its part', (_name, d) => {
		for (const night of [false, true]) {
			const { body, at } = solid(d, night);
			const seen = at(poseAt(0, { night }));
			expect(seen.has(undefined)).toBe(false);
			expect(seen.has('thing')).toBe(true);
			body.free?.();
		}
	});
	it('MA-505: a mortgage is held by its chain, and at its end the chain and the tag are gone', () => {
		const { at } = solid(DEBTS.mortgage);
		const before = at(poseAt(66));
		for (const part of ['owed', 'own', 'pay', 'ring', 'key', 'chain']) expect(before.has(part), part).toBe(true);
		const keys = before.get('key')?.length ?? 0;
		const after = at(freeAt(292));
		expect(after.has('chain')).toBe(false);
		expect(after.has('owed')).toBe(false);
		expect(after.get('key')?.length).toBeLessThan(keys);
	});
	it('MA-505: dark stone is cut off over the line and green under it, at one height that rises with it', () => {
		const { at } = solid(DEBTS.mortgage);
		const seen = at(poseAt(120));
		const planeOf = (part: string): THREE.Plane | undefined =>
			skinsOf(seen.get(part)).flatMap(({ clippingPlanes }) => clippingPlanes ?? [])[0];
		const [under, over] = [planeOf('owed'), planeOf('own')];
		const line = under?.constant ?? 0;
		expect(line).toBeLessThan(0);
		expect(over?.constant).toBeCloseTo(-line, 8);
		at(poseAt(120, { free: 0.5 }));
		expect(under?.constant).toBeCloseTo(line + liftOf(0.5), 8);
		at(poseAt(200));
		expect(under?.constant).toBeLessThan(line);
	});
	it('MA-505: hidden, a loan looks the same wherever it is on its way', () => {
		const { at } = solid(DEBTS.mortgage);
		const count = (pos: number): number | undefined => at(poseAt(pos, { hidden: 1 })).get('owed')?.length;
		expect(count(20)).toBeGreaterThan(0);
		expect(count(20)).toBe(count(250));
	});
	it('MA-505: what is not drawn down is glass until it is free, and none of it while hidden', () => {
		const { at } = solid(DEBTS.building);
		expect(at(poseAt(0)).has('undrawn')).toBe(true);
		expect(at(poseAt(0, { hidden: 1 })).has('undrawn')).toBe(false);
		expect(at(freeAt(37)).has('undrawn')).toBe(false);
	});
	it('MA-505: the chain of a cleared loan lies on the grass', () => {
		const { at } = solid(DEBTS.clear);
		expect(at(freeAt(16)).has('coil')).toBe(true);
		expect(at(poseAt(4)).has('coil')).toBe(false);
	});
	it('MA-504 R1-a5: a loan’s lines are read as it is repaid, and hidden it is one letter wherever it stands', () => {
		const { at } = solid(DEBTS.letter);
		const { now, last } = holdOf(DEBTS.letter, SHOWN).dial;
		const lines = (pose: Pose): string =>
			(at(pose).get('thing') ?? [])
				.map(({ geometry }) => Array.from(geometry.getAttribute('color').array).join())
				.join('|');
		const [first, today, done] = [lines(poseAt(0)), lines(poseAt(now)), lines(poseAt(last))];
		expect(new Set([first, today, done]).size).toBe(3);
		expect(lines(poseAt(now))).toBe(today);
		expect(lines(poseAt(now, { hidden: 1 }))).toBe(lines(poseAt(last, { hidden: 1 })));
		for (const said of [today, done]) expect(lines(poseAt(now, { hidden: 1 }))).not.toBe(said);
	});
	it('MA-505: an open loan has its three empty places, and one glows as it is picked', () => {
		const { at } = solid(DEBTS.open);
		const ghost = (lit: number): number =>
			Math.max(
				...skinsOf(at(poseAt(0, { lit: () => lit })).get('rate')).map((skin) => (skin.opacity < 1 ? skin.opacity : 0))
			);
		for (const gap of ['payment', 'rate', 'ends']) expect(at(poseAt(0)).has(gap), gap).toBe(true);
		expect(ghost(1)).toBeGreaterThan(ghost(0));
	});
	it('MA-505: what is not picked steps back', () => {
		const { at } = solid(DEBTS.mortgage);
		const shade = (lit: number): number => {
			const [skin] = skinsOf(at(poseAt(66, { lit: () => lit })).get('thing'));
			return skin && 'color' in skin && skin.color instanceof THREE.Color ? skin.color.r : Number.NaN;
		};
		expect(shade(0)).toBe(1);
		expect(shade(-1)).toBeLessThan(1);
	});
});

describe('what is printed on it', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});
	// its colours are read before there is a page
	const day = makeStuff(THREE, false);
	const printed = (): string[] => {
		const { c, said } = ink();
		const page = pageOf(c);
		vi.stubGlobal('getComputedStyle', page.getComputedStyle);
		vi.stubGlobal('document', page.document);
		return said;
	};
	const words = (said: string[]): string => said.filter((one) => one.startsWith('fillText')).join(' ');

	it('MA-505: a card is written again as its amounts are hidden, and once its letters have come', async () => {
		const said = printed();
		const { body, at } = solidIn(day, cardOf('part'));
		at(poseAt(0));
		expect(words(said)).toContain('£900');
		said.length = 0;
		await vi.waitFor(() => {
			expect(words(said)).toContain('£900');
		});
		said.length = 0;
		at(poseAt(0, { hidden: 1 }));
		expect(words(said)).toContain('Owed today');
		expect(words(said)).not.toMatch(/900|1,300/);
		body.free?.();
	});
	it('MA-505: a card taken down before its letters came is not written again', async () => {
		const said = printed();
		const { body, at } = solidIn(day, cardOf('part'));
		at(poseAt(0));
		body.free?.();
		said.length = 0;
		await new Promise((done) => setTimeout(done, 5));
		expect(said).toEqual([]);
	});
	it('MA-505: the day an open loan was read is cut into its rock', () => {
		const said = printed();
		expect(solidIn(day, DEBTS.open).at(poseAt(0)).has('date')).toBe(true);
		expect(words(said)).toContain('1 Aug 2026');
	});
});

describe('the drawn island', () => {
	it.each(Object.entries(ALL))('MA-505: %s is drawn with no broken number, by day, by night and hidden', (_name, d) => {
		const subject = holdOf(d, SHOWN);
		const { now, last } = subject.dial;
		for (const night of [false, true]) {
			const body = subject.flat(night);
			for (const hidden of [0, 1])
				for (const pos of [0, now, last * 0.37, last]) {
					const text = allOf(body.draw(poseAt(pos, { hidden, night }), put)).flatMap(({ at }) => Object.values(at));
					expect(text.join(' ')).not.toMatch(/NaN|undefined|Infinity/);
				}
		}
	});
	it('MA-505: it shows what the 3D one shows', () => {
		const at = (d: DebtDrawn, pose: Pose): Set<unknown> => partsOf(holdOf(d, SHOWN).flat(false).draw(pose, put));
		const mortgage = at(DEBTS.mortgage, poseAt(66));
		for (const part of ['owed', 'own', 'pay', 'ring', 'thing', 'key', 'chain'])
			expect(mortgage.has(part), part).toBe(true);
		expect(at(DEBTS.mortgage, freeAt(292)).has('chain')).toBe(false);
		expect(at(DEBTS.building, poseAt(0)).has('undrawn')).toBe(true);
		expect(at(DEBTS.building, poseAt(0, { hidden: 1 })).has('undrawn')).toBe(false);
		expect(at(DEBTS.clear, freeAt(16)).has('coil')).toBe(true);
		const open = at(DEBTS.open, poseAt(0));
		for (const part of ['date', 'payment', 'rate', 'ends']) expect(open.has(part), part).toBe(true);
	});
	it('MA-505: turned away, an open loan’s day and empty places are not seen through it', () => {
		const back = partsOf(holdOf(DEBTS.open, SHOWN).flat(false).draw(poseAt(0.5), put));
		for (const part of ['date', 'rate', 'ends']) expect(back.has(part), part).toBe(false);
	});
	it('MA-505: hidden, its rock is the very same a month of twelve apart, whatever was paid', () => {
		const body = holdOf(DEBTS.mortgage, SHOWN).flat(false);
		const rock = (pos: number, hidden: number): string =>
			allOf(body.draw(poseAt(pos, { hidden }), put))
				.filter(({ at }) => at['data-part'] === 'owed')
				.map(({ at }) => String(at.d))
				.join('');
		expect(rock(240, 1)).toBe(rock(12, 1));
		expect(rock(240, 0)).not.toBe(rock(12, 0));
	});
	it('MA-504 R1-a5: drawn, a loan’s lines are read as it is repaid, and hidden they say nothing', () => {
		const subject = holdOf(DEBTS.letter, SHOWN);
		const { now, last } = subject.dial;
		const body = subject.flat(false);
		const letter = (pos: number, hidden = 0): string => {
			const own = body.draw(poseAt(pos, { hidden }), put).filter(({ at }) => at['data-part'] === 'thing');
			expect(own.length).toBeGreaterThan(0);
			return JSON.stringify(own.map(({ kids }) => kids));
		};
		expect(new Set([letter(now), letter(last), letter(now, 1)]).size).toBe(3);
		expect(letter(now, 1)).toBe(letter(last, 1));
	});
	it('MA-505: the second car of a household is the van it is on Debts', () => {
		const text = (form?: string): string =>
			JSON.stringify(holdOf(DEBTS.car, { hidden: false, form }).flat(false).draw(poseAt(3), put));
		expect(text('van')).not.toBe(text());
	});
	it('MA-505: a card is its front today and its back half a turn on', () => {
		const body = holdOf(cardOf('part'), SHOWN).flat(false);
		const count = (pos: number): number => allOf(body.draw(poseAt(pos), put)).length;
		expect(count(0)).not.toBe(count(1));
	});
});

describe('what is pressed and pointed at', () => {
	const subject = holdOf(DEBTS.mortgage, SHOWN);
	// the engine hands a mesh, or a stand-in for a shape, and both are read by what they carry
	const node = (userData: Record<string, unknown>): THREE.Object3D => Object.assign(new THREE.Object3D(), { userData });
	const there = (d: DebtDrawn, pose: Pose): string[] =>
		HOLD_PARTS.filter((part) => holdOf(d, SHOWN).anchor(part, pose) !== null);

	it('MA-505: a mesh or a shape says its part, and a word that is none says nothing', () => {
		expect(subject.partOf(node({ part: 'key' }))).toBe('key');
		expect(subject.partOf(node({ part: 'roof' }))).toBeNull();
	});
	it('MA-505 QA-d2: on the way to a payment the camera keeps its place at the front of the wheel', () => {
		const held = holdOf(DEBTS.building, SHOWN);
		const first = held.anchor('pay', poseAt(0));
		expect(first, 'no payment stands at today').not.toBeNull();
		for (const at of [0.3, 0.5, 1]) expect(held.anchor('pay', poseAt(at))).toEqual(first);
		expect(holdOf(DEBTS.open, SHOWN).anchor('pay', poseAt(0)), 'none is on record').toBeNull();
	});
	it('MA-505: a payment says its month, whether it is a mesh or a shape', () => {
		expect(subject.placeOf?.(node({ slot: 6 }), poseAt(66))).toBe(66);
		expect(subject.placeOf?.(node({ place: '70' }), poseAt(66))).toBe(70);
		expect(subject.placeOf?.(node({}), poseAt(66))).toBeNull();
	});
	it('MA-505: nothing points at what is not there', () => {
		expect(there(DEBTS.mortgage, poseAt(66))).toEqual(['owed', 'own', 'pay', 'ring', 'thing', 'key', 'chain']);
		expect(there(DEBTS.mortgage, freeAt(292))).toEqual(['own', 'pay', 'ring', 'thing', 'key']);
		expect(there(DEBTS.open, poseAt(0))).toEqual(['owed', 'thing', 'chain', 'date', 'payment', 'rate', 'ends', 'turn']);
		expect(there(DEBTS.clear, freeAt(16))).toEqual(['own', 'pay', 'ring', 'thing', 'coil']);
		expect(there(DEBTS.building, poseAt(0))).toEqual(['owed', 'undrawn', 'pay', 'ring', 'thing', 'key', 'chain']);
		expect(there(DEBTS.reads, poseAt(1))).toContain('rate');
	});
	it('MA-505: what is pointed at comes up with the island as the chain lets go', () => {
		const high = (pose: Pose): number => subject.anchor('thing', pose)?.at[1] ?? Number.NaN;
		expect(high(freeAt(292)) - high(poseAt(292))).toBeCloseTo(liftOf(1), 8);
	});
	it('MA-505: an empty place that is turned away is not in front', () => {
		const open = holdOf(DEBTS.open, SHOWN);
		expect(open.anchor('rate', poseAt(0))?.front).toBe(true);
		expect(open.anchor('rate', poseAt(0.5))?.front).toBe(false);
	});
	it('MA-505: its empty places can be picked, and it has its debt’s colour and its light', () => {
		expect(holdOf(DEBTS.open, SHOWN).small).toEqual(['payment', 'rate', 'ends']);
		expect(subject.small).toEqual([]);
		expect(subject.tone).toBe('c2');
		expect(subject.hour?.(0)).toBeLessThan(0);
	});
});

describe('how it ends', () => {
	it('MA-505: the chain is off before the island is up, and lies on the grass after', () => {
		expect([fallen(0), fallen(0.8), fallen(1)]).toEqual([0, 1, 1]);
		expect([coiled(0.4), coiled(1)]).toEqual([0, 1]);
		expect([tagOff(0), tagOff(0.7)]).toEqual([0, 1]);
	});
	it('MA-505: its links lie in two turns and a tail', () => {
		const xs = Array.from({ length: LINKS }, (_, i) => coilLink(i).at[0]);
		expect(Math.max(...xs)).toBe(xs.at(-1));
	});
	it('MA-505: hidden, every payment of two halves is as high as the next', () => {
		const post = { off: 0.2, interest: 0.5, ahead: false };
		expect(heightsOf(post, 0)).toEqual({ off: 0.2, interest: 0.5, whole: 0 });
		expect(heightsOf(post, 1)).toEqual({ off: 0.5, interest: 0.5, whole: 0 });
		expect(heightsOf({ off: 0, interest: 0.4, ahead: true }, 1)).toEqual({ off: 0, interest: 1, whole: 0 });
		expect(heightsOf({ off: 0, interest: 0, whole: true, ahead: true }, 1).whole).toBe(1);
	});
});
