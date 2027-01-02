/** The payments, the signs, the empty places and the chain of the drawn island (MA-505). */
import type { Shape } from '#lib/world/flat/pen.ts';
import { TAU } from '#lib/world/shapes.ts';
import { RING } from '../../through/size.ts';
import { clamp, mix, soft } from '../../through/sums.ts';
import { coiled, coilLink, fallen, LINKS } from './falls.ts';
import { faceOf, filled, group, lineOf, oval, shaded, stroked, type Frame, type Paints } from './flat-pen.ts';
import { heightsOf } from './heights.ts';
import type { Model } from './look.ts';
import { CHAIN, COIL, NEAR_BY, POST, POST_FOOT, ROOF, SIGN, SOCKET, SOCKET_AT } from './measure.ts';
import { FIELDS, MONTH, monthAt, type Gap, type Post, type Sign } from './places.ts';

/** What stands on the rim, and how near it is: what is behind is drawn before the thing, what is in front after it. */
export interface OnRim {
	near: number;
	shapes: Shape[];
}

function postShapes(f: Frame, c: Paints, angle: number, place: number, post: Post): Shape {
	const wide = 0.058 * (1 + 0.2 * soft(1 - Math.abs(place - f.pose.pos)));
	const [back, front] = [RING - 0.18, RING + 0.18];
	const heights = heightsOf(post, f.pose.hidden);
	const blocks = [
		[heights.off * POST, c.off, c.offTop],
		[heights.interest * POST, c.interest, c.interestTop],
		[heights.whole * POST, c.whole, c.wholeTop],
		[post.over ? 0.07 : 0, c.over, c.offTop]
	] as const;
	const side = Math.sin(angle) > 0 ? -1 : 1;
	const kids: Shape[] = [];
	let y = POST_FOOT * 2;
	for (const [tall, colour, top] of blocks) {
		if (tall < 0.004) continue;
		const at = (turn: number, r: number, h: number) => f.round(angle + turn, r, h);
		const up = y + tall;
		const flank = [
			at(side * wide, front, y),
			at(side * wide, back, y),
			at(side * wide, back, up),
			at(side * wide, front, up)
		];
		kids.push(
			filled(shaded(c, colour, -0.24), Math.abs(Math.sin(angle)) > 0.1 ? faceOf(flank) : ''),
			filled(colour, faceOf([at(-wide, front, y), at(wide, front, y), at(wide, front, up), at(-wide, front, up)])),
			filled(top, faceOf([at(-wide, front, up), at(wide, front, up), at(wide, back, up), at(-wide, back, up)]))
		);
		y = up;
	}
	return group(kids, { 'data-place': String(place), opacity: post.ahead ? 0.62 : 1 }, 'pay');
}

function signShape(f: Frame, c: Paints, angle: number, sign: Sign): Shape {
	const foot = f.round(angle, SIGN.r, POST_FOOT);
	const { k } = foot;
	const at = (x: number, y: number) => ({ ...foot, x: foot.x + x * k, y: foot.y - y * k });
	const post = (x: number, high: number): string => lineOf([at(x, 0), at(x, high)]);
	const wide = Math.max(2, 0.1 * k);
	if (sign === 'gate')
		return group(
			[
				stroked(c.stone, post(-0.3, 0.5) + post(0.3, 0.5) + lineOf([at(-0.3, 0.04), at(0.3, 0.04)]), wide),
				...[-0.3, 0.3].map((x) => oval(c.gold, at(x, 0.58).x, at(x, 0.58).y, 0.08 * k, 0.08 * k))
			],
			{}
		);
	if (sign === 'flag')
		return group(
			[stroked(c.stone, post(0, 1.15), wide), filled(c.flag, faceOf([at(0, 1.15), at(0.48, 0.98), at(0, 0.8)]))],
			{}
		);
	return group(
		[
			stroked(c.stone, post(-0.27, 1.26) + lineOf([at(-0.27, 1.12), at(0.32, 1.12)]), wide * 0.8),
			filled(c.flag, faceOf([at(-0.19, 1.04), at(0.33, 1.04), at(0.33, 0.6), at(-0.19, 0.6)]))
		],
		{}
	);
}

export function flatWheel(c: Paints, { held }: Model): (f: Frame) => OnRim[] {
	return (f) => {
		const all: OnRim[] = [];
		for (let field = 0; field < FIELDS; field++) {
			const place = monthAt(field, f.pose.pos);
			const post = held.post(place);
			const angle = field * MONTH + f.turn;
			if (post) all.push({ near: Math.cos(angle), shapes: [postShapes(f, c, angle, place, post)] });
		}
		for (const { at, sign } of held.signs) {
			if (Math.abs(at - f.pose.pos) > NEAR_BY) continue;
			const angle = at * held.dial.step + SIGN.turn + f.turn;
			all.push({ near: Math.cos(angle) - 0.02, shapes: [signShape(f, c, angle, sign)] });
		}
		return all.sort((a, b) => a.near - b.near);
	};
}

/** Round the month in front. */
export function flatRing(c: Paints, { held }: Model): (f: Frame) => Shape[] {
	return (f) => {
		if (!held.wheel || !held.post(Math.round(f.pose.pos))) return [];
		const points = Array.from({ length: 24 }, (_, i) => {
			const a = (i / 24) * TAU;
			return f.on([Math.sin(a) * 0.5, 0.07, RING + Math.cos(a) * 0.5]);
		});
		return [stroked(c.gold, faceOf(points), Math.max(2, (points[0]?.k ?? 0) * 0.06), 'ring')];
	};
}

/* ---------- the chain ---------- */

export function flatChain(c: Paints, { held, build }: Model): (f: Frame) => Shape[] {
	const foot = ROOF - build.rock.depth;
	return ({ pose, put }) => {
		const e = fallen(pose.free);
		if (!held.chained || e >= 0.99) return [];
		return Array.from({ length: CHAIN.links }, (_, i) => {
			const { x, y, k } = put([0, foot - 0.3 - i * CHAIN.pitch - e * e * CHAIN.fall, 0]);
			return oval('none', x, y, k * (i % 2 ? 0.03 : 0.17), k * 0.27, 'chain', {
				stroke: c.iron,
				'stroke-width': k * 0.085
			});
		});
	};
}

export function flatCoil(c: Paints, { held }: Model): (f: Frame) => Shape[] {
	return (f) => {
		const e = coiled(f.pose.free);
		if (!held.coil || e <= 0.01) return [];
		const links = Array.from({ length: LINKS }, (_, i) => {
			const [x, y, z] = coilLink(i).at;
			const at = f.on([COIL[0] + x * 1.25, COIL[1] + y * 1.25, COIL[2] + z * 1.25]);
			return oval('none', at.x, at.y, at.k * 0.2, at.k * (i % 2 ? 0.05 : 0.1), undefined, {
				stroke: c.coil,
				'stroke-width': at.k * 0.075
			});
		});
		return [group(links, { opacity: clamp(e, 0, 1) }, 'coil')];
	};
}

/* ---------- the empty places ---------- */

/** What would stand there, in units with its foot at 0 and up less than 0. */
function ghostOf(c: Paints, gap: Gap): Shape[] {
	const box = (x: number, y: number, w: number, h: number, fill: string): Shape => ({
		tag: 'rect',
		at: { x: x - w / 2, y: -(y + h), width: w, height: h, fill },
		kids: []
	});
	if (gap === 'payment') return [box(0, 0.06, 0.56, 0.5, c.offTop), box(0, 0.58, 0.56, 0.38, c.interestTop)];
	if (gap === 'rate')
		return [
			box(0, 0, 0.13, 0.66, c.off),
			oval(c.offTop, 0, -1, 0.45, 0.45),
			stroked(c.own[1], 'M-.17 -.8L.17 -1.2', 0.08),
			oval(c.own[1], -0.16, -1.13, 0.085, 0.085),
			oval(c.own[1], 0.16, -0.87, 0.085, 0.085)
		];
	return [
		...[0.28, 0.52, 0.76].map((y) => box(0, y, 0.7, 0.08, c.wall)),
		...[-0.4, 0.4].flatMap((x) => [box(x, 0, 0.2, 1.05, c.offTop), oval(c.line, x, -1.16, 0.11, 0.11)])
	];
}

export function flatSockets(c: Paints, { held }: Model): (f: Frame) => Shape[] {
	const ghosts = new Map(held.gaps.map((gap) => [gap, ghostOf(c, gap)]));
	return (f) =>
		held.gaps.flatMap((gap): Shape[] => {
			const turn = SOCKET_AT[gap] + (held.dial.whole ? f.turn : 0);
			if (Math.cos(turn) < 0) return [];
			const lit = Math.max(0, f.pose.lit(gap));
			const middle = f.round(turn, SOCKET, 0.08);
			const places = gap === 'ends' ? [-0.4, 0.4] : [0];
			const r = (gap === 'ends' ? 0.22 : 0.46) * middle.k;
			const light = places.flatMap((x) => {
				const at = f.on([
					Math.sin(turn) * SOCKET + Math.cos(turn) * x,
					0.08,
					Math.cos(turn) * SOCKET - Math.sin(turn) * x
				]);
				const beam = `M${(at.x - r * 0.9).toFixed(1)} ${at.y.toFixed(1)}L${(at.x - r * 1.3).toFixed(1)} ${(at.y - middle.k * 1.3).toFixed(1)}H${(at.x + r * 1.3).toFixed(1)}L${(at.x + r * 0.9).toFixed(1)} ${at.y.toFixed(1)}Z`;
				return [
					oval(c.stone, at.x, at.y, r * 1.28, r * 0.5),
					oval(c.ink, at.x, at.y, r, r * 0.36),
					oval(c.line, at.x, at.y, r * 0.86, r * 0.29, undefined, { opacity: mix(0.62, 1, lit) }),
					filled(c.line, beam, undefined, { opacity: 0.3 * lit })
				];
			});
			const k = middle.k * mix(0.9, 1.06, lit);
			const ghost = group(ghosts.get(gap) ?? [], {
				transform: `translate(${middle.x.toFixed(1)} ${middle.y.toFixed(1)}) scale(${k.toFixed(3)})`,
				opacity: mix(0.66, 0.96, lit)
			});
			return [group([...light, ghost], {}, gap)];
		});
}
