/** The home being paid for in 3D (MA-504): the painter of `keeper.ts` with three.js, which is handed in. The eye stands at
 * the height of a first floor window, the walls are upright, and the house is moved into the room the page leaves it. A
 * device that cannot keep up gets fewer pixels, then a smaller shadow. */
import type * as THREE from 'three';
import { makeStuff } from '../stuff.ts';
import type { LightRig, Three } from '../types.ts';
import type { Moment, Painter, Point } from './keeper.ts';
import { CLOTH, DEEP, loanAt, NONE, partAt, roomIn, SIDE, TALL, topAt, wallAt, type Glass, type Plan } from './plan.ts';
import { solidCloth, type Hung } from './solid-cloth.ts';
import { solidStoreys, type Storeys } from './solid-front.ts';
import { solidLand, type Land } from './solid-land.ts';
import { solidPen } from './solid-pen.ts';
import { solidPlot, solidRoof, type Roof } from './solid-roof.ts';
import { solidCrane, solidStreet } from './solid-street.ts';

/** How high the eye is, and how far from the middle of the front. */
const EYE = 3.7;
const FAR = 25;
/** How far round to the right it stands: a phone's narrow room sees less of the side. */
const ROUND = { narrow: 0.38, wide: 0.46, under: 0.56 };
/** How near and how far is drawn. */
const NEAR = 1;
const END = 320;
/** Half the width the sun must shade. */
const SHADE = 10.5;
/** A frame this many ms after it was asked for is late; more than `GAP` and the page was busy, or away. */
const LATE = 24;
const GAP = 200;
/** So many late frames and it does with less. */
const PATIENCE = 6;
/** The fewest pixels to a css px, step by step. */
const SHARP = [1.5, 1.15] as const;
const SMALL_SHADOW = 1024;
/** How long it takes to come up over the flat one. */
const FADE_MS = 260;

export interface SolidOptions {
	host: HTMLElement;
	night: boolean;
	/** What its canvas goes before. */
	before: ChildNode | null;
	/** It comes up over the flat one. */
	fade: boolean;
	/** Its graphics are gone. */
	lost: (why: unknown) => void;
}

interface Standing {
	plan: Plan;
	scene: THREE.Scene;
	rig: LightRig;
	land: Land;
	storeys: Storeys;
	roof: Roof;
	cloth: Hung | null;
	crane: { draw: (now: Moment) => void };
	/** What the shadows were last drawn for. */
	shade: string;
}
/** Where the eye looks from: px to a unit at a distance of 1, and where straight ahead is in the picture. */
interface View {
	f: number;
	x: number;
	y: number;
}
type Axis = 'x' | 'z';

export function solidHouse(T: Three, { host, night, before, fade, lost }: SolidOptions): Painter {
	const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
	const s = makeStuff(T, night);
	const pen = solidPen(s);
	const camera = new T.PerspectiveCamera(30, 1, NEAR, END);
	let sharp = Math.min(window.devicePixelRatio || 1, 2);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.type = T.PCFSoftShadowMap;
	renderer.setPixelRatio(sharp);

	const canvas = renderer.domElement;
	canvas.setAttribute('aria-hidden', 'true');
	canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
	const gone = (e: Event): void => {
		e.preventDefault();
		lost(e);
	};
	canvas.addEventListener('webglcontextlost', gone);
	host.insertBefore(canvas, before);
	if (fade) canvas.animate([{ opacity: 0 }, { opacity: 1 }], FADE_MS);

	let now: Standing | null = null;
	let glass: Glass = { w: 0, h: 0, pad: { top: 0, right: 0, bottom: 0, left: 0 } };
	let view: View = { f: 40, x: 0, y: 0 };
	let round = ROUND.wide;

	/* ---------- putting it up ---------- */

	function takeDown(): void {
		if (!now) return;
		now.scene.traverse((node) => {
			if (!(node instanceof T.Mesh)) return;
			const mesh = node as THREE.Mesh;
			mesh.geometry.dispose();
			for (const paint of [mesh.material].flat()) if (!s.skins.includes(paint)) paint.dispose();
			if (node instanceof T.InstancedMesh) node.dispose();
		});
		now.rig.sun.shadow.dispose();
		now = null;
	}
	function build(plan: Plan): void {
		takeDown();
		const scene = new T.Scene();
		const rig = s.light(scene, SHADE);
		if (slow > SHARP.length) rig.sun.shadow.mapSize.set(SMALL_SHADOW, SMALL_SHADOW);
		const land = solidLand(pen, plan);
		const storeys = solidStoreys(pen, plan);
		const roof = plan.empty ? solidPlot(pen, plan) : solidRoof(pen, plan);
		const cloth = plan.w ? solidCloth(pen, plan) : null;
		const crane = solidCrane(pen, plan);
		scene.add(...land.nodes, storeys.node, roof.node, crane.node, solidStreet(pen, plan));
		if (cloth) scene.add(cloth.node);
		now = { plan, scene, rig, land, storeys, roof, cloth, crane, shade: '' };
	}

	/* ---------- looking ---------- */

	function seeFrom(angle: number, x: number, y: number, z: number): Point {
		const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
		const off = FAR - (x * sin + z * cos);
		return { x: view.x + (view.f * (x * cos - z * sin)) / off, y: view.y - (view.f * (y - EYE)) / off };
	}
	/** What must be in the picture. */
	function corners(plan: Plan): (readonly [number, number, number])[] {
		const left = plan.x0 - 0.15;
		const right = plan.x1 + (plan.w ? 0.45 : 0.15);
		const head = TALL + 0.5;
		return [
			[left, 0, 0.1],
			[left, 0, -DEEP],
			[right, 0, 0.1],
			[right, 0, -DEEP],
			[plan.x0, head, 0],
			[right, head, 0],
			[plan.x1, head, -DEEP],
			[plan.pole, TALL + 3.3, -1.7],
			[plan.w ? plan.x1 : 0, plan.w ? Math.max(TALL, topAt(plan, 0) + 0.9) : TALL, CLOTH],
			// nearly all of the crane: its very tip may stand over the edge of its room
			...(plan.w ? [[plan.x1 - 0.5, 13.6, -DEEP - 1.3] as const] : []),
			[0, -0.1, 1.1]
		];
	}
	function fit(to: Glass): void {
		// the same size again would only wipe the picture
		if (to.w !== glass.w || to.h !== glass.h) renderer.setSize(to.w, to.h, false);
		glass = to;
		if (!now) return;
		const room = roomIn(glass);
		round = room.w / room.h < ROUND.under ? ROUND.narrow : ROUND.wide;
		view = { f: 1, x: 0, y: 0 };
		const at = corners(now.plan).map((corner) => seeFrom(round, ...corner));
		const [xs, ys] = [at.map(({ x }) => x), at.map(({ y }) => y)];
		const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
		const f = Math.min(room.w / (r - l), room.h / (b - t));
		view = {
			f,
			x: glass.pad.left + room.w / 2 - ((l + r) / 2) * f,
			// what is left over is more sky than street
			y: glass.pad.top + (room.h - (b - t) * f) * 0.72 - t * f
		};
		const px = NEAR / f;
		const { x, y } = view;
		camera.projectionMatrix.makePerspective(-x * px, (glass.w - x) * px, y * px, (y - glass.h) * px, NEAR, END);
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
	}

	/* ---------- one moment ---------- */

	function draw(m: Moment): void {
		if (!now || !glass.w) return;
		keepUp(m.late);
		const { plan, scene, rig, land, storeys, roof, cloth, crane } = now;
		const angle = round + m.yaw;
		camera.position.set(FAR * Math.sin(angle), EYE, FAR * Math.cos(angle));
		camera.rotation.set(0, angle, 0);
		land.draw(m, { glass, horizon: view.y, unit: view.f / FAR, pan: m.yaw * view.f, pixel: 1 / sharp });
		rig.set(m.along, { x: 0, y: 5.4, z: -1 });
		roof.draw(m, storeys.draw(m));
		cloth?.draw(m);
		crane.draw(m);
		const shade = [m.month, m.rise, m.flag, m.fall?.t ?? 1, m.lean, m.fade > 0.5 && plan.w ? 1 : 0, ...m.steps].join();
		if (shade !== now.shade) renderer.shadowMap.needsUpdate = true;
		now.shade = shade;
		renderer.render(scene, camera);
	}

	let slow = 0;
	let behind = 0;
	function keepUp(late: number): void {
		if (late >= GAP || slow > SHARP.length) return;
		behind = late > LATE ? behind + 1 : Math.max(0, behind - 0.34);
		if (behind <= PATIENCE) return;
		behind = 0;
		const least = SHARP[slow++];
		if (least) {
			sharp = Math.max(1, Math.min(sharp, least));
			renderer.setPixelRatio(sharp);
			renderer.setSize(glass.w, glass.h, false);
		} else if (now) {
			const { shadow } = now.rig.sun;
			shadow.mapSize.set(SMALL_SHADOW, SMALL_SHADOW);
			shadow.map?.dispose();
			shadow.map = null;
			now.shade = '';
		}
	}

	/* ---------- what is under a finger ---------- */

	/** Where the line of sight through a point of the picture meets the plane x = `at` or z = `at`. */
	function meet({ x, y }: Point, angle: number, axis: Axis, at: number): { x: number; y: number; z: number } | null {
		const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
		const [u, v] = [(x - view.x) / view.f, (view.y - y) / view.f];
		const eye = { x: FAR * sin, y: EYE, z: FAR * cos };
		const way = { x: u * cos - sin, y: v, z: -u * sin - cos };
		const t = (at - eye[axis]) / way[axis];
		return t > 0 ? { x: eye.x + way.x * t, y: eye.y + way.y * t, z: eye.z + way.z * t } : null;
	}
	function under(point: Point, m: Moment): string | null {
		if (!now) return null;
		const { plan } = now;
		const angle = round + m.yaw;
		if (plan.w && m.fade < 0.5 && m.top > NONE) {
			const front = meet(point, angle, 'z', CLOTH);
			const on = (y: number): boolean => y >= 0 && y <= m.top + 0.1;
			if (front && front.x >= plan.xs && front.x <= plan.x1 + SIDE && on(front.y))
				return loanAt(plan, m.month, front.y);
			const side = meet(point, angle, 'x', plan.x1 + SIDE);
			if (side && side.z <= CLOTH && side.z >= -(plan.w / plan.W) * DEEP && on(side.y))
				return loanAt(plan, m.month, side.y);
		}
		const wall = meet(point, angle, 'z', 0);
		const name = wall && partAt(plan, m.month, wall.x, wall.y, false);
		if (name) return name;
		const side = meet(point, angle, 'x', angle > 0 ? plan.x1 : plan.x0);
		return side && side.z <= 0 && side.z >= -DEEP ? wallAt(plan, side.y) : null;
	}

	return {
		real: true,
		build,
		fit,
		draw,
		see: (x, y, z, m) => seeFrom(round + m.yaw, x, y, z),
		under,
		free() {
			canvas.removeEventListener('webglcontextlost', gone);
			takeDown();
			for (const skin of s.skins) skin.dispose();
			canvas.remove();
			renderer.dispose();
			renderer.forceContextLoss();
		}
	};
}
