/** The pen of the home's 3D picture (MA-504): its paint as three.js colours, the outlines of its openings, and the few small
 * solids that stand all over it. Lengths are the plan's units. */
import type * as THREE from 'three';
import { blend, type Rgb } from '../sky.ts';
import type { Builder, Stuff, Three, Vec3 } from '../types.ts';
import { clothAt, paintOf, type HousePaint } from './hues.ts';
import type { Hole } from './plan.ts';

/** A pane or a thin plate, standing: its foot in the middle at `at`. */
export type Tile = (b: Builder, w: number, h: number, at: Vec3, colour: THREE.Color) => void;

export interface SolidPen {
	T: Three;
	s: Stuff;
	night: boolean;
	c: HousePaint;
	col: (colour: Rgb) => THREE.Color;
	/** A loan's cloth. */
	dye: (tint: number) => THREE.Color;
	/** A builder for small things on the front, whose boxes have no back. */
	fine: () => Builder;
	/** An opening's outline, `grow` larger at its sides and its top. */
	outline: (into: THREE.Path, hole: Hole, grow?: number) => void;
	/** The frame round an opening, `deep` from the wall outwards, its back at z. */
	frame: (hole: Hole, grow: number, deep: number, z: number) => THREE.BufferGeometry;
	tile: Tile;
	plant: (b: Builder, at: Vec3, high: number, pot: Rgb) => void;
}

/** Throws no shadow: what is small, or far off. */
export function unshaded(group: THREE.Group): THREE.Group {
	for (const one of group.children) one.castShadow = false;
	return group;
}

const LEAVES: readonly (readonly [x: number, y: number, r: number])[] = [
	[0, 0.72, 0.3],
	[-0.16, 0.5, 0.2],
	[0.17, 0.52, 0.2]
];
/** How round an arch is. */
const CURVE = 5;
/** Of a box's six sides the back one is made last. */
const NO_BACK = 30;

export function solidPen(s: Stuff): SolidPen {
	const { T, night } = s;
	const c = paintOf(night);
	const col = ([r, g, b]: Rgb): THREE.Color => new T.Color().setRGB(r, g, b, T.SRGBColorSpace);
	const outline: SolidPen['outline'] = (into, { x, y, w, h, arch }, grow = 0) => {
		const [x0, x1, y1] = [x - w / 2 - grow, x + w / 2 + grow, y + h + grow];
		const r = (x1 - x0) / 2;
		into.moveTo(x0, y);
		into.lineTo(x1, y);
		into.lineTo(x1, arch ? y1 - r : y1);
		if (arch) into.absarc(x, y1 - r, r, 0, Math.PI, false);
		else into.lineTo(x0, y1);
		into.lineTo(x0, y);
	};
	return {
		T,
		s,
		night,
		c,
		col,
		outline,
		dye(tint) {
			const dye = col(clothAt(tint, night));
			// by night the light is blue: the dye is warmer, or it would look like a pension's
			return night ? dye.setRGB(dye.r * 1.14, dye.g * 1.24, dye.b * 0.84) : dye;
		},
		fine() {
			const b = s.build();
			return {
				...b,
				box(w, h, d, o) {
					const solid = new T.BoxGeometry(w, h, d).translate(0, h / 2, 0);
					solid.setIndex(Array.from(solid.getIndex()?.array ?? []).slice(0, NO_BACK));
					return b.add(solid, o);
				}
			};
		},
		frame(hole, grow, deep, z) {
			const shape = new T.Shape();
			outline(shape, hole, grow);
			const inner = new T.Path();
			outline(inner, hole);
			shape.holes.push(inner);
			return new T.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: CURVE }).translate(
				0,
				0,
				z
			);
		},
		tile(b, w, h, at, colour) {
			b.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), { at, col: colour });
		},
		plant(b, [x, y, z], high, pot) {
			b.drum(high * 0.16, high * 0.22, high * 0.34, { at: [x, y, z], col: col(pot), sides: 7 });
			const [dark, pale] = [col(blend(c.leaf, c.ink, 0.12)), col(blend(c.leaf, c.gold, 0.22))];
			for (const [dx, dy, r] of LEAVES)
				b.ball(high * r, { at: [x + dx * high, y + dy * high, z], col: dark, top: pale, fine: 0 });
		}
	};
}
