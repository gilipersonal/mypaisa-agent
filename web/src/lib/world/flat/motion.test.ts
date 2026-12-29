import { describe, expect, it } from 'vitest';
import { bezier, between, clamp, Dials, DROP, FLY, OUT, sizes, soft, Spring } from './motion.ts';
import {
	frameOf,
	gap,
	nearScale,
	onGlass,
	poseOf,
	type Moment,
	type Room,
	type Solid,
	stepOf,
	sunAt,
	UNIT
} from './frame.ts';
import { drift, SKY } from './sky.ts';
import { drawn, mixed, scatter, way } from './pen.ts';
import { capOf, clipped, jar } from './kept.ts';

describe('how the drawn world moves', () => {
	it('MA-497: every ease begins at 0, ends at 1 and only goes on', () => {
		for (const ease of [FLY, OUT, DROP, soft, bezier(0, 0, 1, 1)]) {
			expect(ease(0)).toBe(0);
			expect(ease(1)).toBe(1);
			let was = 0;
			for (let t = 0; t <= 1; t += 0.05) {
				expect(ease(t)).toBeGreaterThanOrEqual(was - 1e-6);
				was = ease(t);
			}
		}
		expect(bezier(0, 0, 1, 1)(0.5)).toBeCloseTo(0.5, 3);
		expect([clamp(5, 0, 1), clamp(-5, 0, 1), between(2, 4, 0.5)]).toEqual([1, 0, 3]);
		expect(sizes(1, 100, 0.5)).toBeCloseTo(10, 6);
		expect(Number.isFinite(sizes(0, 1, 0.5))).toBe(true);
	});

	it('MA-497: a dial goes where it is sent in its time and then is still', () => {
		const d = new Dials();
		expect(d.get('a', 7)).toBe(7);
		d.move('a', 3, 100);
		expect(d.get('a')).toBe(3); // nothing to come from: it is there
		d.move('a', 3, 100);
		expect(d.step(16)).toBe(false); // the same again is no move
		d.move('a', 5, 100);
		expect(d.aim('a')).toBe(5);
		expect(d.step(50)).toBe(true);
		expect(d.get('a')).toBeGreaterThan(3);
		expect(d.get('a')).toBeLessThan(5);
		d.move('a', 3, 100); // back before it was there
		expect(d.step(100)).toBe(false);
		expect(d.get('a')).toBe(3);
		d.move('a', 9, 0);
		expect(d.get('a')).toBe(9);
	});

	it('MA-497: the ring comes to rest exactly where it is going, in under two seconds, whatever the frame rate', () => {
		for (const ms of [8, 16, 40]) {
			const spring = new Spring(2, 5, 660);
			let at = 0;
			let gone = 0;
			while (at !== 2 && gone < 5000) {
				at = spring.step(at, ms);
				gone += ms;
			}
			expect(at).toBe(2);
			expect(gone).toBeLessThan(2000);
		}
	});
});

const solid = (size: number): Solid => ({ size, top: 110, root: 120, bottom: 200, wide: 120, bob: 0 });
const moment = (over: Partial<Moment> = {}): Moment => ({
	turn: 0, zoom: 0, dive: 0, rise: 1, lean: 0, fx: 0, fy: 0, fz: 0, fu: 0, calm: false, ...over
}); // prettier-ignore

describe('where the islands of the drawn world are', () => {
	const rooms: Room[] = [
		{ x: 0, y: 200, w: 390, h: 420 },
		{ x: 20, y: 120, w: 780, h: 460 },
		{ x: 0, y: 0, w: 1400, h: 640 }
	];
	const five = [1, 0.6, 0.5, 0.4, 0.15].map(solid);

	it('MA-497: the shorter way round is taken, and with one or two there is no way round', () => {
		expect([0, 1, 2, 3, 4].map((i) => gap(i, 0, 5))).toEqual([0, 1, 2, -2, -1]);
		expect(gap(0, 5, 5)).toBe(0);
		expect(gap(4, 5, 5)).toBe(-1);
		expect([gap(0, 1, 2), gap(1, 0, 2)]).toEqual([-1, 1]);
		expect(stepOf(5) * 5).toBeCloseTo(Math.PI * 2);
	});

	it('MA-497: on one scale each island is as large as what it holds, and the one in front is in the middle and nearest', () => {
		for (const room of rooms) {
			const f = frameOf(five, room);
			five.forEach((s, i) => {
				const p = poseOf(s, i, 5, moment({ turn: i }), f, 1, 0);
				expect(p.u / f.scale).toBeCloseTo(s.size, 6);
				expect(p.x).toBeCloseTo(room.x + room.w / 2, 6);
				const rest = five.map((o, k) => poseOf(o, k, 5, moment({ turn: i }), f, 1, 0));
				expect(Math.max(...rest.map((o) => o.z))).toBe(p.z);
				for (const o of rest) expect(o.y - (five[rest.indexOf(o)]?.top ?? 0) * o.u).toBeGreaterThanOrEqual(room.y);
			});
		}
	});

	it('MA-497: whichever comes to the front, its roof and its lowest stone are inside the room', () => {
		const hill: Solid = { ...solid(1), top: 170, bottom: 110 };
		const deep: Solid = { ...solid(1), top: 90, bottom: 260 };
		for (const room of rooms) {
			const f = frameOf([hill, deep], room);
			for (const [i, s] of [hill, deep].entries()) {
				const p = poseOf(s, i, 2, moment({ turn: i }), f, 1, 0);
				expect(p.y - s.top * p.u).toBeGreaterThanOrEqual(room.y);
				expect(p.y + s.bottom * p.u).toBeLessThanOrEqual(room.y + room.h);
			}
		}
	});

	it('MA-497: near, an island fits the room, and nothing in the picture is ever not a number', () => {
		for (const room of rooms) {
			const f = frameOf(five, room);
			for (const s of five) expect(nearScale(s, f) * 2 * s.wide).toBeLessThanOrEqual(room.w);
			for (const over of [
				{ zoom: 1 },
				{ zoom: 0.5, turn: 0.5 },
				{ dive: 1, zoom: 1, fu: 1, fx: 40 },
				{ rise: 0 },
				{ calm: true }
			])
				five.forEach((s, i) => {
					const p = poseOf(s, i, 5, moment(over), f, 0.5, 1);
					expect(Object.values(p).every(Number.isFinite)).toBe(true);
				});
		}
		expect(frameOf([], { x: 0, y: 0, w: 300, h: 300 }).scale).toBe(1);
	});

	it('MA-497: a thing dived to stands in the middle, a part of nothing is not shown, and a lifted island is higher', () => {
		const room: Room = { x: 0, y: 0, w: 800, h: 600 };
		const f = frameOf(five, room);
		const at = moment({ zoom: 1, dive: 1, fx: 40, fy: -30, fz: 0, fu: Math.log(4), calm: true });
		const p = poseOf(solid(1), 0, 5, at, f, 1, 0);
		expect(p.x + 40 * p.u).toBeCloseTo(400, 0);
		expect(p.y - 30 * p.u).toBeCloseTo(312, 0);
		expect(poseOf(solid(1), 0, 5, moment(), f, 0, 0).fade).toBe(0);
		const [low, high] = [0, 1].map((lift) => poseOf(solid(0.4), 0, 5, moment(), f, 1, lift).y);
		expect(high ?? 0).toBeLessThan(low ?? 0);
	});

	it('MA-497: a point of an island faced straight on is where its sheet is drawn', () => {
		const f = frameOf(five, { x: 0, y: 0, w: 800, h: 600 });
		const p = poseOf(solid(1), 0, 5, moment({ calm: true }), f, 1, 0);
		const g = onGlass(p, 10, -20);
		expect(g.x).toBeCloseTo(p.x + 10 * p.u);
		expect(g.y).toBeCloseTo(p.y - 20 * p.u);
		expect(UNIT).toBe(2);
	});

	it('MA-497: the sun goes from left to right, highest in the middle', () => {
		const room: Room = { x: 10, y: 0, w: 1000, h: 600 };
		const [a, b, c] = [0, 0.5, 1].map((t) => sunAt(t, room));
		expect(a?.x).toBe(110);
		expect(c?.x).toBe(910);
		expect(b?.y ?? 0).toBeLessThan(a?.y ?? 0);
		expect(a?.y).toBeCloseTo(c?.y ?? 0);
	});

	it('MA-497: a cloud never leaves for good, however far the ring has turned', () => {
		for (const c of SKY)
			for (const orbit of [-400, -7, 0, 3, 900]) {
				const x = drift(c, 1000, orbit, 0);
				expect(x).toBeGreaterThanOrEqual(-c.w * 1.21);
				expect(x).toBeLessThanOrEqual(1000 + c.w * 1.21);
			}
	});
});

describe('what the drawn world is drawn with', () => {
	it('MA-497: numbers are written short, and a scatter is the same on every visit', () => {
		expect(way`M${1.23456} ${-2}h${'3'}`).toBe('M1.23 -2h3');
		const [a, b] = [scatter(7), scatter(7)];
		const said = [a(0, 1), a(0, 1), a(5, 6)];
		expect([b(0, 1), b(0, 1), b(5, 6)]).toEqual(said);
		expect(said[2]).toBeGreaterThanOrEqual(5);
		expect(mixed('one')).not.toBe(mixed('two'));
		expect(mixed('one')).toBe(mixed('one'));
	});

	it('MA-497: the fresh green covers the part it rose by, true as an area', () => {
		for (const part of [0.05, 0.25, 0.5, 0.9]) {
			const cut = 1 - capOf(part);
			let green = 0;
			for (let i = 0; i < 20000; i++) {
				const y = -1 + (i + 0.5) / 10000;
				if (y > cut) green += (2 * Math.sqrt(1 - y * y)) / 10000;
			}
			expect(green / Math.PI).toBeCloseTo(part, 2);
		}
	});

	it('MA-497: a tree says it rose, fell or is not known, and one worth nothing is a stump', () => {
		const inks = (o: Parameters<typeof clipped>[1]): string => JSON.stringify(drawn((p) => { clipped(p, o); })); // prettier-ignore
		expect(inks({ nth: 0, up: 0.2 })).toContain('wf-rose');
		expect(inks({ nth: 1, down: 0.2 })).toContain('wf-lost');
		expect(inks({ nth: 1, down: 0.2 })).not.toContain('wf-rose');
		expect(inks({ nth: 2 })).toMatch(/wf-i2.*wf-l3/);
		const stump = inks({ nth: 2, down: 1, dead: true });
		expect(stump).toContain('wf-lost');
		expect(stump).not.toContain('wf-i1');
	});

	it('MA-497: a jar fills as its term goes by and wears its lock', () => {
		const put = (o: Parameters<typeof jar>[1]): string => JSON.stringify(drawn((p) => { jar(p, o); })); // prettier-ignore
		expect(put({ gone: 0.5 })).toContain('"y":-10,');
		expect(put({})).not.toContain('clip-path');
		expect(put({ locked: true }).length).toBeGreaterThan(put({}).length);
	});
});
