/** The 3D house's storeys (MA-504), one on the other: their walls with real openings, their windows, which light as the
 * cloth goes past them, and the light those throw on the wall. */
import type * as THREE from 'three';
import { clamp, mix, soft } from '../ring.ts';
import { blend } from '../sky.ts';
import type { Vec3 } from '../types.ts';
import { litAt } from './hours.ts';
import type { Moment } from './keeper.ts';
import { cutAt, DEEP, glowOf, type Hole, type Pane, type Plan, type Sash, type Storey } from './plan.ts';
import { depthsOf, dress, RECESS, stocked, type Front } from './solid-dress.ts';
import { HALO_F, HALO_V } from './solid-glsl.ts';
import { unshaded, type SolidPen } from './solid-pen.ts';

/** One pane: where its middle is, in its storey, and how large. */
interface Light {
	pane: Pane;
	at: Vec3;
	w: number;
	h: number;
	/** It is on the side that goes away, and looks to the right. */
	round: boolean;
}
interface Standing {
	storey: Storey;
	node: THREE.Group;
	panes: THREE.InstancedMesh;
	lights: Light[];
	cut: { value: number };
	fade: { value: number };
}
export interface Storeys {
	node: THREE.Group;
	/** Answers how high they stand now. */
	draw: (now: Moment) => number;
}

/** A wall's paint, which goes pale from the right where a part is not theirs. */
function wallPaint({ T, c, col, night }: SolidPen) {
	const paint = new T.MeshLambertMaterial({ vertexColors: true });
	const uniforms = { uCut: { value: 99 }, uFade: { value: 0 }, uPale: { value: col(c.pale) } };
	const after = (code: string, chunk: string, more: string): string => code.replace(chunk, `${chunk}\n${more}`);
	paint.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		const where = 'vWx = (modelMatrix * vec4(transformed, 1.0)).x;';
		shader.vertexShader = `varying float vWx;\n${after(shader.vertexShader, '#include <begin_vertex>', where)}`;
		const pale = 'mix(diffuseColor.rgb, uPale, 0.86 * uFade * smoothstep(uCut - 0.012, uCut + 0.012, vWx))';
		const uses = 'varying float vWx; uniform float uCut, uFade; uniform vec3 uPale;';
		shader.fragmentShader = `${uses}\n${after(shader.fragmentShader, '#include <color_fragment>', `diffuseColor.rgb = ${pale};`)}`;
	};
	paint.customProgramCacheKey = () => `house-wall-${String(night)}`;
	return { paint, cut: uniforms.uCut, fade: uniforms.uFade };
}

/* ---------- one storey ---------- */

function walls({ T, c, col, night, outline }: SolidPen, { plan, storey, b }: Front): void {
	const { W, x0, x1 } = plan;
	const { h, style, tone, sashes } = storey;
	const shape = new T.Shape([new T.Vector2(x0, 0), new T.Vector2(x1, 0), new T.Vector2(x1, h), new T.Vector2(x0, h)]);
	const open = (hole: Hole): void => {
		const path = new T.Path();
		outline(path, hole);
		shape.holes.push(path);
	};
	sashes.forEach(open);
	// a hair above the ground, or the hole would cut the wall's own foot
	if (storey.door) open({ ...storey.door, y: 0.001 });
	const deep = RECESS[style];
	const colours = { col: col(c[tone]), top: col(blend(c[tone], c.white, night ? 0.03 : 0.07)) };
	b.add(
		new T.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -deep),
		colours
	);
	b.box(W, h, DEEP - deep, { at: [0, 0, -(DEEP + deep) / 2], ...colours });
}

function window({ c, col, frame, tile }: SolidPen, { storey, b, fine }: Front, sash: Sash): void {
	const { style } = storey;
	const { x, y, w, h } = sash;
	const trim = col(c.trim);
	if (sash.arch) {
		fine.add(frame(sash, 0.085, 0.1, -0.05), { col: trim });
		if (style === 'arch') fine.box(0.15, 0.2, 0.12, { at: [x, y + h, 0.03], col: trim });
	} else {
		for (const way of [-1, 1]) fine.box(0.08, h, 0.1, { at: [x + way * (w / 2 + 0.04), y, 0], col: trim });
		b.box(w + 0.24, 0.1, 0.16, { at: [x, y + h, 0.02], col: trim });
	}
	if (style === 'loggia') return;
	const back = -RECESS[style] + 0.1;
	b.box(w + 0.28, 0.08, 0.24, { at: [x, y - 0.08, 0.04], col: trim });
	tile(fine, 0.04, h, [x, y, back], trim);
	tile(fine, w, 0.04, [x, y + h * 0.56, back], trim);
}

/** The side that is seen is plainer, with the same windows at the same floors. */
function sideWindows({ T, c, col }: SolidPen, { plan, storey, fine }: Front): Light[] {
	const trim = col(c.trim);
	const x = plan.x1;
	const w = 0.62;
	const corner = (plan.w / plan.W) * DEEP + 0.25;
	const bar = (wide: number, high: number, y: number, z: number): void => {
		const plate = new T.PlaneGeometry(wide, high).translate(0, high / 2, 0);
		fine.add(plate, { at: [x + 0.06, y, z], turn: [0, Math.PI / 2, 0], col: trim });
	};
	return storey.floors.flatMap((floor) =>
		depthsOf(plan).map((back): Light => {
			const [y, h] = [floor.y + floor.h * 0.24, floor.h * 0.54];
			fine.box(0.07, h + 0.14, w + 0.14, { at: [x, y - 0.07, -back], col: trim });
			fine.box(0.15, 0.07, w + 0.24, { at: [x + 0.04, y - 0.1, -back], col: trim });
			bar(0.035, h, y, -back);
			bar(w, 0.035, y + h * 0.56, -back);
			const pane = { side: plan.w > 0 && back < corner, up: storey.y + y, h, x };
			return { pane, at: [x + 0.042, y + h / 2, -back], w, h, round: true };
		})
	);
}

/** The posts at its corners, the line where the lenders' stretch begins, and the ledge over it. */
function edges({ c, col }: SolidPen, { plan, storey, b }: Front): void {
	const { W, x0, x1, xs } = plan;
	const { h } = storey;
	const trim = col(c.trim);
	b.box(0.3, h, 0.3, { at: [x1 - 0.1, 0, -DEEP + 0.1], col: trim });
	for (const x of [x0 + 0.1, x1 - 0.1]) b.box(0.3, h, 0.3, { at: [x, 0, -0.1], col: trim });
	if (plan.w && xs > x0 + 0.5) b.box(0.2, h, 0.1, { at: [xs, 0, 0.005], col: trim });
	const ledge = h < 0.4 ? 0.04 : 0.13;
	b.box(W + 0.26, ledge, DEEP + 0.26, { at: [0, h - ledge, -DEEP / 2], col: trim });
}

/** All its panes, in one draw: a little darker at their heads. */
function glazed({ T }: SolidPen, lights: readonly Light[]): THREE.InstancedMesh {
	const plate = new T.PlaneGeometry(1, 1);
	const corners = plate.getAttribute('position');
	const shade = Array.from({ length: corners.count }, (_, i) => (corners.getY(i) > 0 ? 0.84 : 1)).flatMap((k) => [
		k,
		k,
		k
	]);
	plate.setAttribute('color', new T.BufferAttribute(new Float32Array(shade), 3));
	const panes = new T.InstancedMesh(plate, new T.MeshBasicMaterial({ vertexColors: true }), lights.length);
	const place = new T.Object3D();
	lights.forEach(({ at, w, h, round }, i) => {
		place.position.set(...at);
		place.rotation.y = round ? Math.PI / 2 : 0;
		place.scale.set(w, h, 1);
		place.updateMatrix();
		panes.setMatrixAt(i, place.matrix);
	});
	panes.frustumCulled = false;
	return panes;
}

function storeyOn(pen: SolidPen, plan: Plan, storey: Storey): Standing {
	const { s, fine } = pen;
	const front: Front = { plan, storey, b: s.build(), fine: fine() };
	const frieze = storey.style === 'frieze';
	walls(pen, front);
	if (!frieze) for (const sash of storey.sashes) window(pen, front, sash);
	const lights = [
		...storey.sashes.map((pane): Light => {
			const { x, y, w, h } = pane;
			return { pane, at: [x, y + h / 2, -RECESS[storey.style] + 0.012], w: w + 0.04, h: h + 0.04, round: false };
		}),
		...(frieze ? [] : sideWindows(pen, front))
	];
	edges(pen, front);
	dress(pen, front);

	const { paint, cut, fade } = wallPaint(pen);
	const node = new pen.T.Group();
	node.name = `storey-${storey.id}`;
	for (const part of [front.b.done(storey.id), unshaded(front.fine.done(`${storey.id}-fine`))]) {
		for (const one of part.children) if (one instanceof pen.T.Mesh && one.material === s.skins[0]) one.material = paint;
		node.add(part);
	}
	const things = stocked(pen, storey, paint);
	if (things) node.add(things);
	const panes = glazed(pen, lights);
	panes.name = 'panes';
	node.add(panes);
	return { storey, node, panes, lights, cut, fade };
}

/* ---------- the light on the wall ---------- */

/** What a window throws round itself, and on how much of the wall. */
const REACH = 0.95;
function halosOf({ T }: SolidPen, lights: readonly { light: Light; storey: Storey }[]) {
	const plate = new T.PlaneGeometry(1, 1);
	const strength = new T.InstancedBufferAttribute(new Float32Array(lights.length), 1);
	plate.setAttribute('aS', strength);
	const colour = { value: new T.Vector3() };
	const paint = new T.ShaderMaterial({
		vertexShader: HALO_V,
		fragmentShader: HALO_F,
		uniforms: { uC: colour },
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending
	});
	const node = new T.InstancedMesh(plate, paint, lights.length);
	node.frustumCulled = false;
	node.renderOrder = 5;
	const place = new T.Object3D();
	lights.forEach(({ light: { at, w, h, round }, storey }, i) => {
		const [x, y, z] = at;
		place.position.set(round ? x + 0.02 : x, storey.y + y - 0.03, round ? z : 0.11);
		place.rotation.y = round ? Math.PI / 2 : 0;
		place.scale.set(w + REACH, h + REACH, 1);
		place.updateMatrix();
		node.setMatrixAt(i, place.matrix);
	});
	return { node, strength, colour };
}

/* ---------- all of them ---------- */

export function solidStoreys(pen: SolidPen, plan: Plan): Storeys {
	const { T, c, col, night } = pen;
	const node = new T.Group();
	const standing = plan.storeys.map((storey) => storeyOn(pen, plan, storey));
	const thrown = standing.flatMap(({ storey, lights }) =>
		storey.style === 'frieze' ? [] : lights.map((light) => ({ light, storey }))
	);
	const [ground] = plan.storeys;
	if (ground && plan.door) {
		const { x, w, h } = plan.door;
		const pane = { x, up: 0, h, side: false };
		thrown.push({ light: { pane, at: [x, h * 0.7, 0], w: w * 1.3, h, round: false }, storey: ground });
	}
	const halos = halosOf(pen, thrown);
	for (const one of standing) node.add(one.node);
	node.add(halos.node);
	const dark = col(c.glass);
	const pale = col(blend(c.pale, c.ink, night ? 0.1 : 0.12));
	let was = '';

	/** How lit a pane is, 0 to 1, and how far it has gone pale. */
	function lightOf(pane: Pane, { i }: Storey, now: Moment): { on: number; off: number } {
		const off = now.fade * soft((pane.x - cutAt(plan, now.kept[i] ?? 1)) / 0.3 + 0.5);
		return { on: mix(glowOf(pane, now.full), 1, now.fade) * now.arrival.lit(pane) * (1 - off), off };
	}
	function light(now: Moment): void {
		const key = [now.full, now.rise, now.fade, now.hour.lamp, ...now.kept].map((x) => x.toFixed(3)).join();
		if (key === was) return;
		was = key;
		const lit = litAt(night, now.hour.lamp);
		const [warm, bright, one] = [col(lit), col(blend(lit, c.white, 0.25)), new T.Color()];
		for (const { storey, lights, panes } of standing) {
			lights.forEach(({ pane }, n) => {
				const { on, off } = lightOf(pane, storey, now);
				one.copy(dark).lerp((n * 7 + storey.i) % 3 ? warm : bright, on);
				panes.setColorAt(n, one.lerp(pale, off * 0.9));
			});
			if (panes.instanceColor) panes.instanceColor.needsUpdate = true;
		}
		const lamp = lampOf(now, night);
		thrown.forEach(({ light: { pane, round }, storey }, n) => {
			halos.strength.setX(n, lightOf(pane, storey, now).on * lamp * (round ? 0.5 : 1));
		});
		halos.strength.needsUpdate = true;
	}

	return {
		node,
		draw(now) {
			let y = 0;
			standing.forEach(({ storey, node: one, cut, fade }, i) => {
				const grown = now.arrival.storey(i);
				one.position.set(0, y, 0.3 * (now.steps[i] ?? 0));
				one.scale.y = grown;
				one.visible = grown > 0.001;
				y += storey.h * grown;
				cut.value = cutAt(plan, now.kept[i] ?? 1);
				fade.value = now.fade;
			});
			light(now);
			const glow = (night ? 0.34 : 0.3) + 0.2 * clamp(now.flag, 0, 1);
			halos.colour.value.fromArray(blend(c.gold, c.coral, 0.2)).multiplyScalar(glow);
			return y;
		}
	};
}
/** How strongly lamps and windows light what is round them: barely in the morning, fully at dusk and at night. */
export const lampOf = ({ hour }: Moment, night: boolean): number => (night ? 1 : soft((hour.lamp - 0.3) / 0.7));
