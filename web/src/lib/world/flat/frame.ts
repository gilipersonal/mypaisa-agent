/** Where the islands of the drawn world are at one moment (MA-497): the ring, the way near, and what that makes of each
 * island, worked out afresh for each frame from a handful of numbers. No page: px in, px out. */
import { between, clamp, sizes, soft } from './motion.ts';

/** Units to px in an island's own sheets, and how far off the eye is that sees it turn. */
export const UNIT = 2;
export const EYE = 980;

/** What is left of the host once the cards and sheets over it are taken off. */
export interface Room {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** An island as the frame sees it. */
export interface Solid {
	/** The root of its area against its face: how large it is on the one scale. 0 when there is nothing of it. */
	size: number;
	/** In units: how high its things stand, how deep its root and what hangs go, how far its things reach to a side. */
	top: number;
	root: number;
	bottom: number;
	wide: number;
	/** How far off the ring's own line it floats, so no two ride at one height. */
	bob: number;
}

export interface Frame {
	room: Room;
	/** px a unit is for an island of size 1, on the ring. */
	scale: number;
	/** The ring's middle, the turf's height in front, how far it is to a side, and how much higher its back is. */
	cx: number;
	y0: number;
	rx0: number;
	up0: number;
	/** Close to: the ring's half width, the height of the middle, and where the ground begins. */
	rx1: number;
	cy: number;
	ground: number;
	narrow: boolean;
}

export function frameOf(solids: readonly Solid[], room: Room): Frame {
	const { x, y, w, h } = room;
	const narrow = w < 520;
	const sky = clamp(h * 0.12, 26, 78);
	const base = clamp(h * 0.05, 10, 30);
	// one scale for land and stone: the largest at which each island fits in the middle with what hangs from it
	const there = solids.filter((s) => s.size > 0);
	// they come to the front at one height, so the highest roof and the lowest stone count together, whosever they are
	const above = Math.max(0, ...there.map((s) => s.top * s.size));
	const tall = above + Math.max(0, ...there.map((s) => s.bottom * s.size));
	const broad = Math.max(0, ...there.map((s) => 212 * s.size));
	const scale = there.length
		? Math.max(1e-4, Math.min((w * (narrow ? 0.68 : 0.56)) / broad, (h - sky - base) / tall))
		: 1;
	return {
		room,
		scale,
		narrow,
		cx: x + w / 2,
		y0: y + sky + (h - sky - base - tall * scale) * 0.5 + above * scale,
		rx0: Math.min(w * (narrow ? 0.43 : 0.42), 460),
		up0: Math.min(h * 0.13, 84),
		rx1: Math.max(w * 0.62, 230),
		cy: y + h * (narrow ? 0.55 : 0.54),
		ground: y + h - clamp(h * 0.15, 34, 96)
	};
}

/** Px a unit is once an island is near: it fills what is left of the sky under those that wait. */
export function nearScale(s: Solid, f: Frame): number {
	const { w, h } = f.room;
	const high = h * (f.narrow ? 0.92 : 0.85) - clamp(h * 0.12, 26, 78) * 0.4;
	return Math.max(1e-3, Math.min((w * 0.97) / (2 * s.wide), high / (s.top + s.root * 0.92), f.narrow ? 3 : 4));
}

/** How far island `i` is from the front, in islands, the short way round; past two there is no way round. */
export function gap(i: number, turn: number, count: number): number {
	const d = i - turn;
	return count > 2 ? ((((d + count / 2) % count) + count) % count) - count / 2 : d;
}
/** The angle from one island to the next. */
export const stepOf = (count: number): number => (count > 2 ? (Math.PI * 2) / count : 1.75);

export interface Moment {
	turn: number;
	/** 0 the ring, 1 an island near; then 0 the island, 1 one thing of it. */
	zoom: number;
	dive: number;
	/** 0 before the islands have risen into the ring, 1 after. */
	rise: number;
	/** How far the pointer leans the picture, in degrees. */
	lean: number;
	/** The middle of the thing dived to, in units, its sheet's depth, and the log of its scale. */
	fx: number;
	fy: number;
	fz: number;
	fu: number;
	calm: boolean;
}

export interface Pose {
	x: number;
	y: number;
	/** Px a unit is. */
	u: number;
	/** Degrees it is turned by. */
	yaw: number;
	fade: number;
	/** 0 in front to 2 at the back; and how many islands from the front, with its side. */
	back: number;
	from: number;
	/** Its place in the pile, nearest on top. */
	z: number;
}

/** Where one island is. `part` is how much of it is shown, `lift` how much higher it rides. */
export function poseOf(s: Solid, i: number, count: number, m: Moment, f: Frame, part: number, lift: number): Pose {
	const { room } = f;
	const from = gap(i, m.turn, count);
	const angle = from * stepOf(count);
	const sn = Math.sin(angle);
	const back = 1 - Math.cos(angle);
	const front = soft(1 - Math.abs(from));
	const size = f.scale * s.size;
	const up = clamp(room.h * 0.07, 14, 46) * lift;

	// on the ring; the room above it is the page's, so no roof goes up into it
	const far = 1 / (1 + back * 0.27);
	const u0 = Math.max(1e-3, size * far);
	const x0 = f.cx + sn * f.rx0 * (0.86 + 0.14 * far);
	const y0 = Math.max(f.y0 - back * f.up0 + s.bob * f.up0, room.y + 8 + s.top * u0 + Math.max(0, up - 8)) - up;

	// near: the one in front fills the sky, the others wait small along its top
	const small = Math.max(1e-3, size * 0.46);
	const u1 = nearScale(s, f);
	const waits = Math.max(room.y + clamp(room.h * 0.17, 40, 120) - back * 8 + s.bob * 14, room.y + 4 + s.top * small);
	const x1 = f.cx + sn * f.rx1;
	const y1 = between(waits, f.cy - ((s.root * 0.92 - s.top) / 2) * u1, front);

	let u = m.zoom > 0 ? sizes(u0, sizes(small, u1, front), m.zoom) : u0;
	let x = between(x0, x1, m.zoom);
	let y = between(y0, y1, m.zoom);
	let yaw = m.calm ? 0 : 26 * sn + m.lean * (0.6 + 0.4 * front);
	let fade = 1 - between(0.15, 0.3, m.zoom) * back;

	if (m.dive > 0 && Math.abs(from) < 0.5) {
		// the island comes on until the thing is in the middle, and turns a little so that it stands in front
		const close = Math.exp(m.fu);
		const uu = sizes(u, close, m.dive);
		const t = (uu - u || 1e-6) / (close - u || 1e-6);
		yaw -= clamp(m.fx / 9, -13, 13) * m.dive;
		const shift = Math.sin((yaw * Math.PI) / 180) * m.fz;
		x += (f.cx - (m.fx + shift) * close - x) * t;
		y += (room.y + room.h * 0.52 - m.fy * close - y) * t;
		u = uu;
	} else if (m.dive > 0) {
		x -= m.fx * m.dive * 0.5;
		y -= 26 * m.dive;
		fade *= 1 - 0.5 * m.dive;
	}
	if (m.rise < 1) {
		const e = soft(clamp(m.rise * 1.7 - Math.abs(from) * 0.22, 0, 1));
		y += (1 - e) * room.h * 0.16;
		u *= (0.8 + 0.2 * e) * (1 + Math.sin(e * Math.PI) * 0.03);
		fade *= e;
	}
	return {
		x,
		y,
		u: Math.max(4e-4, u * Math.sqrt(Math.max(0, part))),
		yaw,
		fade: part < 4e-4 ? 0 : fade,
		back,
		from,
		z: 10 + Math.round((2 - back) * 24)
	};
}

/** A point of an island, in units and at the depth of its sheet, on the glass. */
export function onGlass(p: Pose, x: number, y: number, z = 0): { x: number; y: number } {
	const t = (p.yaw * Math.PI) / 180;
	const along = x * UNIT + z * UNIT * Math.sin(t);
	const g = EYE / (EYE + along * Math.tan(t));
	return { x: p.x + (p.u / UNIT) * along * g, y: p.y + p.u * y * g };
}

/** The sun's way over the picture: today at the left, the last month at the right. */
export function sunAt(t: number, room: Room): { x: number; y: number } {
	return {
		x: room.x + room.w * between(0.1, 0.9, t),
		y: room.y + clamp(room.h * 0.13, 40, 92) - 4 * t * (1 - t) * clamp(room.h * 0.07, 14, 44)
	};
}
