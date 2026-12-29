/** How the world is framed (MA-497): from which side and how far off the camera looks at the ring, at one island and at one
 * thing, so that each fills what the page's cards and sheets leave clear, on a phone and on a wide desk alike. The lens is
 * long (20 degrees), so that near and far differ little and the islands can be compared. Pure numbers, no three.js. */
import {
	angleAt,
	clamp,
	geo,
	LAND,
	mix,
	soft,
	standOf,
	type Lay,
	type Moment,
	type Ring,
	type Room,
	type Size
} from './ring.ts';
import type { ThingModel, Vec3, WorldPad } from './types.ts';

export const LENS = 20;
/** Half the lens, as a slope: what half the picture's height shows at a distance of 1. */
export const HALF = Math.tan(((LENS / 2) * Math.PI) / 180);
/** Narrower than this, the picture is a phone's: a sheet covers its foot. */
export const NARROW = 700;

/** The picture's own box, in px: its size, what the page covers, and the room that leaves. */
export interface Glass {
	w: number;
	h: number;
	pad: WorldPad;
	room: Room;
}

/** Where the camera is: the point it looks at, how far up it stands (radians), and how far off. */
export interface Pose {
	x: number;
	y: number;
	z: number;
	up: number;
	far: number;
	/** How far the island looked at is turned, so that its thing faces us. */
	yaw: number;
	/** Where the thing stands across its island: how far apart two of them are. */
	across: number;
}

export interface Point {
	x: number;
	y: number;
	z: number;
}

/** A point the picture must hold: both ways, or only across it, or only up it. */
interface Held extends Point {
	only?: 'across' | 'up';
}

export const focalOf = (glass: Glass): number => glass.h / 2 / HALF;

/** Where a point of the world is in the picture, in px; `k` is how many px a length of 1 is there, `d` how far off. */
export function project(v: Point, pose: Pose, glass: Glass): { x: number; y: number; k: number; d: number } {
	const y = v.y - pose.y;
	const z = v.z - pose.z;
	const cos = Math.cos(pose.up);
	const sin = Math.sin(pose.up);
	const d = pose.far - y * sin - z * cos;
	const k = focalOf(glass) / Math.max(0.1, d);
	return {
		x: glass.pad.left + glass.room.w / 2 + (v.x - pose.x) * k,
		y: glass.pad.top + glass.room.h / 2 - (y * cos - z * sin) * k,
		k,
		d
	};
}

/** The nearest pose from which every point is inside the room. With `x` the camera keeps to that line, and stands far
 * enough off for both sides; `head` keeps that many px free above. Each round measures from the last one's distance; nine
 * are more than enough for a hundredth of a px. */
export function fitted(
	points: readonly Held[],
	glass: Glass,
	o: { up: number; z?: number; x?: number; head?: number }
): Pose {
	const f = focalOf(glass);
	const cos = Math.cos(o.up);
	const sin = Math.sin(o.up);
	const head = o.head ?? 0;
	const pose: Pose = { x: o.x ?? 0, y: 0, z: o.z ?? 0, up: o.up, far: 60, yaw: 0, across: 0 };
	for (let round = 0; round < 9; round++) {
		let left = Infinity;
		let right = -Infinity;
		let top = Infinity;
		let foot = -Infinity;
		for (const p of points) {
			const y = p.y - pose.y;
			const z = p.z - pose.z;
			const k = f / Math.max(2, pose.far - y * sin - z * cos);
			if (p.only !== 'up') {
				left = Math.min(left, (p.x - pose.x) * k);
				right = Math.max(right, (p.x - pose.x) * k);
			}
			if (p.only !== 'across') {
				const v = -(y * cos - z * sin) * k;
				top = Math.min(top, v);
				foot = Math.max(foot, v);
			}
		}
		const wide = o.x === undefined ? right - left : 2 * Math.max(-left, right);
		if (o.x === undefined) pose.x += ((left + right) / 2 / f) * pose.far;
		pose.y -= (((top + foot) / 2 / f) * pose.far) / Math.max(0.3, cos);
		pose.far *= Math.max(wide / glass.room.w, (foot - top) / (glass.room.h - head));
	}
	pose.y += ((head / 2 / f) * pose.far) / cos;
	return pose;
}

export function betweenPoses(a: Pose, b: Pose, t: number): Pose {
	return {
		x: mix(a.x, b.x, t),
		y: mix(a.y, b.y, t),
		z: mix(a.z, b.z, t),
		up: mix(a.up, b.up, t),
		far: geo(a.far, b.far, t),
		yaw: mix(a.yaw, b.yaw, t),
		across: mix(a.across, b.across, t)
	};
}

/* ---------- the three levels ---------- */

/** What the ring's framing has to know of what stands on it. */
export interface Scenery {
	ring: Ring;
	lay: Lay;
	glass: Glass;
	/** Each island's radius, and the height of what stands on it when it is modelled at LAND. */
	radii: readonly number[];
	tops: readonly number[];
	/** 0 true sizes, 1 all the same. */
	even: number;
	/** The ground, and how far before the ring the loose stones lie on it; null with none. */
	floor: number;
	row: number | null;
	/** The world draws the sun itself, and keeps a little sky for it. */
	sun: boolean;
}

/** The ring with island `i` in front. Its land and the stones under it stay in the picture whole; on a phone the
 * neighbours may run out at the sides, on a desk they may not. */
export function ringPose(i: number, s: Scenery): Pose {
	const { ring, lay, glass, radii } = s;
	const now: Moment = { turn: angleAt(ring, i), near: 0, even: s.even };
	const points: Held[] = [];
	let middle = 0;
	radii.forEach((r, j) => {
		const size: Size = { r, part: 1, lift: 0 };
		const p = standOf(j, ring, lay, size, now);
		const top = ((s.tops[j] ?? LAND) * r) / LAND;
		points.push({ x: p.x, y: p.y + top + 0.42, z: p.z, only: 'up' });
		if (j === i) middle = p.x;
		if (j !== i && Math.abs(p.angle) >= 2) return;
		const kept = j === i ? 1.12 : mix(0.02, 0.98, lay.wide) * (Math.cos(p.angle) > -0.5 ? 1 : 0.4);
		points.push(
			{ x: p.x + p.r * kept, y: p.y, z: p.z, only: 'across' },
			{ x: p.x - p.r * kept, y: p.y, z: p.z, only: 'across' }
		);
	});
	points.push({ x: 0, y: s.floor - 0.25, z: lay.rz + (s.row === null ? 0 : s.row + 0.8), only: 'up' });
	const beside = (step: number): number => (ring.closed ? (radii[(i + step + ring.n) % ring.n] ?? 0) : 0);
	return fitted(points, glass, {
		up: lay.up,
		// a little towards the larger neighbour, so that the picture stays in balance
		x: middle + (beside(1) - beside(-1)) * 0.3,
		head: s.sun ? clamp(glass.room.h * 0.11, 22, 60) : 0
	});
}

/** One island, filling the sky the same whichever it is; its root may run under the foot of the picture. */
export function islePose(top: number, lay: Lay, glass: Glass): Pose {
	const root = glass.w < NARROW ? 0.16 : 0.42;
	return fitted(
		[
			{ x: -LAND * 1.08, y: 0, z: 0 },
			{ x: LAND * 1.08, y: 0, z: 0 },
			{ x: 0, y: clamp(top, 2.2, 7.5) + 0.35, z: -LAND * 0.15, only: 'up' },
			{ x: 0, y: -LAND * root, z: 0, only: 'up' }
		],
		glass,
		{ up: lay.upNear, x: 0 }
	);
}

/** On which side of its island a thing stands, as an angle from the front. Seen from a little behind the middle, so that
 * two things there are not told apart by a hair. */
export const bearing = (at: Vec3): number => Math.atan2(at[0], at[2] + LAND * 1.15);

/** How far an island turns so that a thing on it comes to the front: less than all the way, so that where it stands on
 * the island is still seen. */
export const turnFor = (at: Vec3): number => -clamp(bearing(at), -0.95, 0.95) * 0.9;

/** One thing, its island turned to show it. A small one is seen from higher up, over what stands before it. */
export function thingPose(thing: Pick<ThingModel, 'at' | 'h' | 'r'>, lay: Lay, glass: Glass): Pose {
	const yaw = turnFor(thing.at);
	const cos = Math.cos(yaw);
	const sin = Math.sin(yaw);
	const [tx, y, tz] = thing.at;
	const x = tx * cos + tz * sin;
	const z = -tx * sin + tz * cos;
	const { r, h } = thing;
	const small = soft((LAND * 0.34 - Math.max(h, r * 1.6)) / (LAND * 0.34));
	const aside = Math.max(r * 1.55, h * 0.62, LAND * 0.15);
	const pose = fitted(
		[
			{ x: x - aside, y, z },
			{ x: x + aside, y, z },
			{ x, y: y + Math.max(h * 1.1, LAND * 0.17), z, only: 'up' },
			{ x, y: y - Math.max(h * 0.16, LAND * 0.07), z: z + r, only: 'up' }
		],
		glass,
		{ up: mix(0.3, 0.25, lay.wide) + 0.2 * small, z, x, head: glass.w < NARROW ? 30 : 0 }
	);
	return { ...pose, yaw, across: x };
}

/** From one thing to the next the camera draws back a little and comes in again, more when they stand far apart. */
export function hopPose(a: Pose, b: Pose, t: number): Pose {
	const pose = betweenPoses(a, b, t);
	const apart = clamp(Math.abs(a.across - b.across) / LAND, 0.1, 0.8);
	return { ...pose, far: pose.far * (1 + 0.5 * Math.sin(Math.PI * t) * apart) };
}
