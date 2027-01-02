/** What the loan bought, as it stands on the plot in 3D (MA-505): the very picture it has on Debts (MA-503) and what goes
 * with it. By a home's gate hangs the lender's key with the lender's tag; on the last day the tag comes off. */
import type * as THREE from 'three';
import { paintsOf } from '#lib/pictures/paints.ts';
import { home } from '#lib/pictures/solid/homes.ts';
import { key } from '#lib/pictures/solid/homes-key.ts';
import { kitOf } from '#lib/pictures/solid/homes-kit.ts';
import { heapsOf, pour, pouredOut } from '#lib/pictures/solid/things.ts';
import type { AnyHome } from '#lib/pictures/homes-form.ts';
import type { Look } from '#lib/pictures/types.ts';
import type { Builder, Stuff, Vec3 } from '#lib/world/types.ts';
import { HUB } from '../../through/size.ts';
import { clamp, mix, soft } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import { canvasPaper, cardWords, FACE, fontsIn, printBack, printFront } from './faces.ts';
import { tagOff } from './falls.ts';
import {
	flowers,
	gardenBush,
	gardenTree,
	placeIn,
	roundFence,
	sorted,
	stepping,
	type Hues,
	type Wardrobe
} from './kit.ts';
import type { Model } from './look.ts';
import { CARD, PLOT, SOCKET_AT } from './measure.ts';

export interface Stand {
	node: THREE.Group;
	move: (pose: Pose) => void;
	free?: () => void;
}
interface Making {
	s: Stuff;
	c: Hues;
	w: Wardrobe;
	m: Model;
}

/** A thing in its own sizes, made as large as it fits and set down with the middle of its foot at a place. */
function settle(
	{ T }: Stuff,
	node: THREE.Object3D,
	o: { at: readonly [number, number]; turn: number; wide: number; high: number }
): THREE.Group {
	const box = new T.Box3().setFromObject(node);
	const [size, middle] = [box.getSize(new T.Vector3()), box.getCenter(new T.Vector3())];
	node.position.set(-middle.x, -box.min.y, -middle.z);
	const held = new T.Group();
	held.add(node);
	held.scale.setScalar(Math.min(o.wide / size.x, o.high / size.y));
	held.rotation.y = o.turn;
	held.position.set(o.at[0], PLOT, o.at[1]);
	return held;
}

/** How full it is changes what stands there: a loan's lines are read as it is repaid, and with amounts hidden no walls
 * say how much of a home is drawn. Each is made when it is first seen. */
function asFull(s: Stuff, m: Model, make: (look: Look) => THREE.Object3D): Stand {
	const node = new s.T.Group();
	const made = new Map<number | undefined, THREE.Object3D>();
	return {
		node,
		move(pose) {
			const look = m.look(pose.hidden > 0.5, pose.pos);
			if (!made.has(look.full)) {
				const one = make(look);
				made.set(look.full, one);
				node.add(one);
			}
			for (const [full, one] of made) one.visible = full === look.full;
		}
	};
}

/* ---------- a home ---------- */

const HOME = { at: [-0.42, -0.32], turn: 0.34, wide: 4.9, high: 4.45 } as const;
/** Its front door's place on the plot, near enough for a path. */
const DOOR = [0.75, 1.55] as const;
const KEY: { at: Vec3; turn: number; k: number } = { at: [2.72, PLOT, 0.92], turn: 0.16, k: 0.78 };
/** How far towards whoever looks the tag hangs before its key. */
const TAG_FRONT = 0.08;

function homeStand({ s, c, w, m }: Making): Stand {
	const { T } = s;
	const node = new T.Group();
	const what = m.held.what as AnyHome;
	const paints = paintsOf(s, m.tone);
	const die = s.dice('home');
	const own = asFull(s, m, (look) => {
		const heap = s.build();
		home(placeIn(s, heap), paints, { ...look, s, die: s.dice('its home') }, what, 'bare');
		return settle(s, w.dress(heap.done('home'), 'thing'), HOME);
	});

	const sort = sorted(s, ({ z }) => (z > TAG_FRONT ? 'tag' : 'key'));
	key(placeIn(s, sort.all), kitOf(s, paints, die), 2.4, 1);
	const gate = new T.Group();
	const tag = w.dress(sort.done('tag'), 'key');
	gate.add(w.dress(sort.done('key'), 'key'), tag);
	gate.position.set(...KEY.at);
	gate.rotation.y = KEY.turn;
	gate.scale.setScalar(KEY.k);

	const plants = garden({ s, c, w, m }, die);
	node.add(own.node, gate, plants.node);
	return {
		node,
		move(pose) {
			own.move(pose);
			plants.move(pose);
			const e = tagOff(pose.free);
			tag.visible = e < 0.99;
			tag.position.set(e * 0.8, e * -2.7, e * 0.65);
			tag.scale.setScalar(Math.max(0.01, 1 - e * e));
		}
	};
}

/** It is as old as the loan: small on the day it was borrowed, grown on the last. */
function garden({ s, c, w, m }: Making, die: () => number): Stand {
	const node = new s.T.Group();
	const grown: { one: THREE.Object3D; k: number; from: number }[] = [];
	const grow = (at: readonly [number, number], k: number, from: number, make: (heap: Builder) => void): void => {
		const heap = s.build();
		make(heap);
		const one = w.dress(heap.done('plant'), 'thing');
		one.position.set(at[0], PLOT, at[1]);
		node.add(one);
		grown.push({ one, k, from });
	};
	const heap = s.build();
	const p = placeIn(s, heap).sub([0, PLOT, 0]);
	const edge = HUB - 0.24;
	stepping(
		p,
		c,
		Array.from({ length: 5 }, (_, i) => [
			mix(DOOR[0], 0, soft(i / 4)) + (i % 2 ? 0.05 : -0.05),
			mix(DOOR[1] + 0.35, HUB - 0.28, i / 4)
		])
	);
	roundFence(p, c, edge, 0.17, 1, 0.46);
	roundFence(p, c, edge, -0.17, -1.5, 0.46);
	for (const side of [-0.36, 0.36])
		p.box(0.13, 0.66, 0.13, { at: [side, 0, HUB - 0.32], col: c.wash }).box(0.18, 0.05, 0.18, {
			at: [side, 0.66, HUB - 0.32],
			col: c.tone
		});
	// a letterbox
	p.box(0.07, 0.5, 0.07, { at: [0.72, 0, 3], col: c.line })
		.box(0.22, 0.13, 0.32, { at: [0.72, 0.5, 3], col: c.tone })
		.add(
			new s.T.CylinderGeometry(0.11, 0.11, 0.32, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
			{
				at: [0.72, 0.63, 3],
				col: c.tone
			}
		)
		.box(0.02, 0.18, 0.03, { at: [0.85, 0.57, 2.93], col: c.gold });
	node.add(w.dress(heap.done('garden'), 'thing'));

	const trees = [
		[-2.95, -0.9, 2.9, 0.36, 0.35, 13],
		[1.95, -2.55, 3.3, 0.45, 0.7, 0],
		[-1.3, -3, 2.6, 0.45, 0.1, 0]
	] as const;
	for (const [x, z, k, from, tint, fruit] of trees)
		grow([x, z], k, from, (b) => {
			gardenTree(placeIn(s, b), c.green, die, tint, fruit);
		});
	const bushes = [
		[-1.75, 2.25, 0.28],
		[-1.3, 2.55, 0.22],
		[1.6, 2.3, 0.25],
		[-3.1, 0.75, 0.3],
		[-3.15, 0.1, 0.24],
		[3.1, -0.5, 0.3]
	] as const;
	for (const [x, z, wide] of bushes)
		grow([x, z], 1, 0.4, (b) => {
			gardenBush(placeIn(s, b), c.green, wide, die);
		});
	return {
		node,
		move(pose) {
			const old = Math.pow(clamp(m.held.age(pose.pos), 0, 1), 0.7);
			for (const { one, k, from } of grown) one.scale.setScalar(k * mix(from, 1, old));
		}
	};
}

/* ---------- a paper, and what else was lent for ---------- */

/** Its picture, whole. */
function picture({ s, w, m }: Making, look: Look): THREE.Group {
	const heaps = heapsOf(s);
	pour(s, heaps, m.held.what, look);
	return w.dress(pouredOut(s, heaps, m.held.what), 'thing');
}

function letterStand({ s, c, w, m }: Making): Stand {
	const node = new s.T.Group();
	const die = s.dice('letter');
	const heap = s.build();
	const p = placeIn(s, heap).sub([0, PLOT, 0]);
	// from it a short path goes to each empty place, or to the month in front
	const ways = m.held.gaps.length ? m.held.gaps.map((gap) => SOCKET_AT[gap]) : [0];
	for (const turn of ways)
		stepping(
			p,
			c,
			[0, 1, 2].map((i) => {
				const [r, a] = [1.7 + i * 0.72, turn * (0.72 + i * 0.12)];
				return [Math.sin(a) * r, Math.cos(a) * r];
			})
		);
	gardenTree(p.sub([-2.75, 0, -1.55], 0, 2.5), c.green, die, 0.4, 9);
	gardenTree(p.sub([2.9, 0, -1.3], 0, 1.7), c.green, die, 0.8);
	const bushes = [
		[-3, 0.1, 0.32],
		[-2.5, -0.35, 0.24],
		[3.05, 0.15, 0.3],
		[1.9, 0.9, 0.22]
	] as const;
	for (const [x, z, wide] of bushes) gardenBush(p.sub([x, 0, z]), c.green, wide, die);
	flowers(p, die, 22, [2.5, 3.5], [c.wall, c.gold, c.pale]);
	const turn = m.held.left ? 0.12 : -0.06;
	const own = asFull(s, m, (look) =>
		settle(s, picture({ s, c, w, m }, look), { at: [-0.15, -0.55], turn, wide: 4.5, high: 4.25 })
	);
	node.add(own.node, w.dress(heap.done('round it'), 'thing'));
	return { node, move: own.move };
}

/* ---------- a car ---------- */

const CAR = { at: [0.05, -0.35], turn: -0.16, wide: 5.3, high: 3.9 } as const;

function carStand({ s, c, w, m }: Making): Stand {
	const node = new s.T.Group();
	const die = s.dice('car');
	const heap = s.build();
	const p = placeIn(s, heap).sub([0, PLOT, 0]);
	// the drive: two rows of flags under the wheels, grass between them
	const drive = p.sub([CAR.at[0], 0, CAR.at[1]], CAR.turn);
	for (const z of [-0.98, 0.98])
		for (let i = 0; i < 9; i++)
			drive.box(0.68, 0.05, 0.62, {
				at: [-2.9 + i * 0.725, 0, z],
				col: c.wash.clone().lerp(c.sand, 0.2 + (i % 3) * 0.14),
				rough: 0.02
			});
	gardenTree(p.sub([1.5, 0, -2.75], 0, 3.6), c.green, die, 0.5, 11);
	gardenTree(p.sub([-2.1, 0, -2.5], 0, 2.5), c.green, die, 0.85);
	const bushes = [
		[2.95, 1.35, 0.32],
		[2.5, 1.85, 0.22],
		[-3.15, 0.95, 0.26],
		[3.3, -1, 0.28]
	] as const;
	for (const [x, z, wide] of bushes) gardenBush(p.sub([x, 0, z]), c.green, wide, die);
	p.sub([-3.05, 0, -0.95])
		.drum(0.17, 0.13, 0.18, { col: c.line })
		.drum(0.06, 0.05, 3.1, { at: [0, 0.16, 0], col: c.line, sides: 6 })
		.bar([0, 3.12, 0], [0.62, 3.34, 0.1], 0.07, { col: c.line })
		.drum(0.24, 0.07, 0.18, { at: [0.62, 3.2, 0.1], col: c.line })
		.ball(0.13, { at: [0.62, 3.2, 0.1], col: c.gold, glow: true });
	flowers(p, die, 34, [2.9, 3.6], [c.wall, c.gold, s.paint('c1', 'lit')]);
	const car = settle(s, picture({ s, c, w, m }, m.look(false)), CAR);
	car.position.y += 0.05;
	node.add(car, w.dress(heap.done('round it'), 'thing'));
	return { node, move: () => undefined };
}

/* ---------- a card ---------- */

function cardShape({ T }: Stuff): THREE.Shape {
	const { w, h, r } = CARD;
	const [x, y] = [-w / 2, -h / 2];
	const shape = new T.Shape();
	shape
		.moveTo(x + r, y)
		.lineTo(x + w - r, y)
		.quadraticCurveTo(x + w, y, x + w, y + r);
	shape.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	shape.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
	shape.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
	return shape;
}

/** Its printed side: written again when amounts are hidden, and when the letters have come. */
function printed(
	{ s, m }: Making,
	shape: THREE.BufferGeometry,
	back: boolean
): { mesh: THREE.Mesh; write: (hidden: boolean) => void } {
	const { T } = s;
	const sheet = canvasPaper(FACE.w, FACE.h);
	const map = sheet ? new T.CanvasTexture(sheet.canvas) : null;
	if (map) {
		map.colorSpace = T.SRGBColorSpace;
		map.anisotropy = 8;
	}
	const mesh = new T.Mesh(
		shape,
		new T.MeshLambertMaterial({
			map,
			emissive: s.paint('cream', 'wash'),
			emissiveMap: map,
			emissiveIntensity: map ? (s.night ? 0.42 : 0.24) : 0
		})
	);
	mesh.position.z = back ? -0.108 : 0.108;
	mesh.rotation.y = back ? Math.PI : 0;
	mesh.receiveShadow = true;
	return {
		mesh,
		write(hidden) {
			const { card } = m.held;
			if (!sheet || !map || !card) return;
			sheet.clear();
			(back ? printBack : printFront)(sheet.paper, cardWords(m.d, card, hidden, m.known), s.night);
			map.needsUpdate = true;
		}
	};
}

/** A band of light that crosses the card as it is turned. */
function shine({ T }: Stuff): THREE.CanvasTexture | null {
	const sheet = canvasPaper(512, 64);
	const c = sheet?.canvas.getContext('2d');
	if (!sheet || !c) return null;
	const band = c.createLinearGradient(0, 0, 512, 0);
	for (const [at, see] of [
		[0, 0],
		[0.42, 0],
		[0.49, 0.5],
		[0.52, 0.1],
		[0.55, 0.34],
		[0.6, 0],
		[1, 0]
	] as const)
		band.addColorStop(at, `rgb(255 255 255 / ${String(see)})`);
	c.fillStyle = band;
	c.fillRect(0, 0, 512, 64);
	const map = new T.CanvasTexture(sheet.canvas);
	map.rotation = -0.5;
	map.center.set(0.5, 0.5);
	return map;
}

function cardStand(making: Making): Stand {
	const { s, c, w, m } = making;
	const { T } = s;
	const node = new T.Group();
	const card = new T.Group();
	const outline = cardShape(s);
	const slab = s.build().add(
		new T.ExtrudeGeometry(outline, {
			depth: 0.14,
			bevelSize: 0.035,
			bevelThickness: 0.035,
			bevelSegments: 1,
			curveSegments: 6
		}).translate(0, 0, -0.07),
		{ col: c.wall }
	);
	card.add(w.dress(slab.done('card'), 'thing'));
	const face = new T.ShapeGeometry(outline, 6);
	const [uv, corners] = [face.getAttribute('uv'), face.getAttribute('position')];
	for (let i = 0; i < uv.count; i++) uv.setXY(i, corners.getX(i) / CARD.w + 0.5, corners.getY(i) / CARD.h + 0.5);
	const sides = [false, true].map((back) => printed(making, face, back));
	const light = shine(s);
	const band = new T.MeshBasicMaterial({ map: light, transparent: true, opacity: light ? 0.5 : 0, depthWrite: false });
	const bands = [1, -1].map((side) => {
		const mesh = new T.Mesh(face, band);
		mesh.position.z = side * 0.116;
		mesh.rotation.y = side < 0 ? Math.PI : 0;
		return mesh;
	});
	for (const mesh of [...sides.map((side) => side.mesh), ...bands]) {
		mesh.userData.part = 'thing';
		card.add(mesh);
	}
	card.position.y = CARD.foot + CARD.h / 2;
	card.rotation.x = -0.05;

	const heap = s.build();
	const p = placeIn(s, heap);
	const die = s.dice('card');
	p.box(3.9, 0.3, 1.5, { at: [0, PLOT, 0], col: c.stone, rough: 0.02 });
	p.box(3.3, 0.34, 1.05, { at: [0, 0.38, 0], col: c.wash, rough: 0.02 });
	const bushes = [
		[-2.75, 1.5, 0.34],
		[-2.2, 2, 0.24],
		[2.7, 1.6, 0.32],
		[3.15, 0.9, 0.24],
		[-3, -1.1, 0.36],
		[2.8, -1.6, 0.36]
	] as const;
	for (const [x, z, wide] of bushes) gardenBush(p.sub([x, PLOT, z]), c.green, wide, die);
	flowers(p.sub([0, PLOT, 0]), die, 34, [2.5, 3.55], [c.wall, c.gold, s.paint('c2', 'lit')]);
	node.add(card, w.dress(heap.done('its foot'), 'thing'));

	let written: boolean | null = null;
	let gone = false;
	const write = (hidden: boolean): void => {
		written = hidden;
		for (const side of sides) side.write(hidden);
	};
	fontsIn(() => {
		if (!gone && written !== null) write(written);
	});
	return {
		node,
		move(pose) {
			const hidden = pose.hidden > 0.5;
			if (hidden !== written) write(hidden);
			if (light) light.offset.x = Math.sin(-pose.pos * m.held.dial.step) * 1.1 + 0.34;
		},
		free() {
			gone = true;
		}
	};
}

const MADE: Record<Model['build']['scene'], (making: Making) => Stand> = {
	home: homeStand,
	car: carStand,
	letter: letterStand,
	card: cardStand
};
export const stand = (making: Making): Stand => MADE[making.m.build.scene](making);
