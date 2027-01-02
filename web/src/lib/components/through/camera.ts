/** From where the turning island is looked at (MA-501): whole at rest, or near to a part, each as large as what the page
 * leaves clear allows. The lens is long, so a height near the front and one further back can be compared. Pure numbers:
 * the 3D canvas and the drawn one both look through this, so a height is as true in one as in the other. */
import { UP } from './size.ts';
import { clamp, mix } from './sums.ts';
import type { Anchor, Bounds, Vec3, WorldPad } from './types.ts';

/** How far off it stands, at rest and near. */
const FAR = 35;
const NEAR = 27;
/** How much of the room's smaller side a part's radius fills, near. */
const FILL = 0.47;
/** Room that is covered altogether still counts as this much, in px. */
const LEAST = 60;

export interface Size {
	w: number;
	h: number;
}

/** The point looked at, from which side and how high (radians), how far off, how long the lens is (px that one unit takes
 * at a distance of one), and where on the page that point lies. */
export interface Look {
	x: number;
	y: number;
	z: number;
	side: number;
	up: number;
	far: number;
	lens: number;
	cx: number;
	cy: number;
}

export interface Seen {
	x: number;
	y: number;
	k: number;
	d: number;
}

export function seen(v: Vec3, l: Look): Seen {
	const [x, y, z] = [v[0] - l.x, v[1] - l.y, v[2] - l.z];
	const across = x * Math.cos(l.side) - z * Math.sin(l.side);
	const towards = x * Math.sin(l.side) + z * Math.cos(l.side);
	const [cos, sin] = [Math.cos(l.up), Math.sin(l.up)];
	const k = l.lens / Math.max(1, l.far - y * sin - towards * cos);
	return { x: l.cx + across * k, y: l.cy - (y * cos - towards * sin) * k, k, d: towards * cos + y * sin };
}

/** What the page leaves clear, in px. */
export function roomOf(size: Size, pad: WorldPad): Size & { x: number; y: number } {
	return {
		x: pad.left,
		y: pad.top,
		w: Math.max(LEAST, size.w - pad.left - pad.right),
		h: Math.max(LEAST, size.h - pad.top - pad.bottom)
	};
}

const AROUND = 24;

/** All of it: its bounds touch the room's sides, or its top and foot, whichever come first. */
export function restLook(bounds: Bounds, size: Size, pad: WorldPad): Look {
	const room = roomOf(size, pad);
	const look: Look = { x: 0, y: 0, z: 0, side: 0, up: bounds.up ?? UP, far: FAR, lens: 1, cx: 0, cy: 0 };
	let [wide, top, foot] = [0, Infinity, -Infinity];
	const hold = (v: Vec3): void => {
		const at = seen(v, look);
		wide = Math.max(wide, Math.abs(at.x));
		top = Math.min(top, at.y);
		foot = Math.max(foot, at.y);
	};
	hold([-1, bounds.top, 0]);
	hold([1, bounds.top, 0]);
	for (let i = 0; i < AROUND; i++) {
		const [sin, cos] = [Math.sin((i / AROUND) * 2 * Math.PI), Math.cos((i / AROUND) * 2 * Math.PI)];
		hold([sin * bounds.r, -0.1, cos * bounds.r]);
		hold([sin * bounds.foot, -bounds.depth, cos * bounds.foot]);
	}
	const lens = Math.min(room.w / 2 / wide, room.h / (foot - top));
	return { ...look, lens, cx: room.x + room.w / 2, cy: room.y + room.h / 2 - ((top + foot) / 2) * lens };
}

export function nearLook(part: Anchor, size: Size, pad: WorldPad): Look {
	const room = roomOf(size, pad);
	const [x, y, z] = part.at;
	return {
		x,
		y,
		z,
		side: part.yaw ?? 0,
		up: part.up ?? 0.24,
		far: NEAR,
		lens: ((Math.min(room.w, room.h) * FILL) / part.r) * NEAR,
		cx: room.x + room.w / 2,
		cy: room.y + room.h / 2
	};
}

/** On the way from one to the other. It grows by the same part of itself each moment, so that it seems to come evenly. */
export function between(a: Look, b: Look, t: number): Look {
	const at = (of: (l: Look) => number): number => mix(of(a), of(b), t);
	const far = at((l) => l.far);
	return {
		x: at((l) => l.x),
		y: at((l) => l.y),
		z: at((l) => l.z),
		side: at((l) => l.side),
		up: at((l) => l.up),
		far,
		lens: Math.exp(mix(Math.log(a.lens / a.far), Math.log(b.lens / b.far), t)) * far,
		cx: at((l) => l.cx),
		cy: at((l) => l.cy)
	};
}

/** Where it comes from on arrival: nearer, in the middle of the page, as the islands of Assets stood. */
export function comingLook(rest: Look, size: Size, pad: WorldPad): Look {
	const room = roomOf(size, pad);
	const down = rest.cy - (room.y + room.h / 2);
	return { ...rest, lens: rest.lens * 1.28, cx: size.w / 2, cy: mix(rest.cy, size.h / 2 + down, 0.6) };
}

export const WHOLE: WorldPad = { top: 0, right: 0, bottom: 0, left: 0 };

/** A pad with no side less than nothing. */
export function padded(was: WorldPad, to: Partial<WorldPad>): WorldPad {
	const all = { ...was, ...to };
	const held = (x: number): number => (Number.isFinite(x) ? clamp(x, 0, 1e5) : 0);
	return { top: held(all.top), right: held(all.right), bottom: held(all.bottom), left: held(all.left) };
}
