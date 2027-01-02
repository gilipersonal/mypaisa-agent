/** The wheel of payments (MA-505): the ground's rim is a path of twelve fields, a month each, and on each stands that
 * month's payment: a green foot for what came off the loan, a gold head for its interest, as clear as glass while it is
 * still to come. Signs stand at its start, where its rate changes and at its end, and a ring lies round the month in
 * front. */
import type * as THREE from 'three';
import type { Stuff } from '#lib/world/types.ts';
import type { Bench } from '#lib/pictures/bench.ts';
import { HUB, liftOf, RING } from '../../through/size.ts';
import { mix, soft } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import { heightsOf } from './heights.ts';
import { placeIn, wedge, type Hues, type Wardrobe } from './kit.ts';
import { NEAR_BY, POST, POST_FOOT, SIGN } from './measure.ts';
import { FIELDS, MONTH, monthAt, type Held, type Sign } from './places.ts';

/* ---------- the signs ---------- */

function startSign(p: Bench, c: Hues): void {
	p.box(0.085, 1.26, 0.085, { at: [-0.27, 0, 0], col: c.wall })
		.box(0.13, 0.05, 0.13, { at: [-0.27, 1.26, 0], col: c.tone })
		.box(0.62, 0.06, 0.05, { at: [0.02, 1.1, 0], col: c.wall })
		.bar([-0.24, 0.93, 0], [-0.08, 1.11, 0], 0.035, { col: c.shade })
		.box(0.52, 0.44, 0.045, { at: [0.07, 0.6, 0], col: c.tone })
		.box(0.46, 0.38, 0.05, { at: [0.07, 0.63, 0], col: c.wash })
		.cut(
			[
				[-0.15, 0],
				[0.15, 0],
				[0.15, 0.13],
				[0, 0.27],
				[-0.15, 0.13]
			],
			0.06,
			{ at: [0.07, 0.69, 0], col: c.tone }
		)
		.box(0.07, 0.1, 0.064, { at: [0.07, 0.69, 0], col: c.wash });
	for (const x of [-0.12, 0.26]) p.box(0.014, 0.07, 0.014, { at: [x, 1.04, 0], col: c.ink });
}
function rateFlag(p: Bench, c: Hues): void {
	p.drum(0.1, 0.07, 0.07, { col: c.stone })
		.drum(0.03, 0.022, 1.15, { col: c.wall, sides: 6 })
		.ball(0.045, { at: [0, 1.17, 0], fine: 0, col: c.gold })
		.cut(
			[
				[0, -0.32],
				[0.46, -0.28],
				[0.36, -0.16],
				[0.46, -0.05],
				[0, 0]
			],
			0.02,
			{ at: [0.02, 1.12, 0], col: c.tone }
		);
}
function endGate(p: Bench, c: Hues): void {
	for (const x of [-0.3, 0.3])
		p.box(0.13, 0.42, 0.13, { at: [x, 0, 0], col: c.wash })
			.box(0.18, 0.05, 0.18, { at: [x, 0.42, 0], col: c.tone })
			.ball(0.06, { at: [x, 0.52, 0], fine: 0, col: c.gold });
	p.box(0.6, 0.03, 0.2, { col: c.lit });
}
const DRAW: Record<Sign, (p: Bench, c: Hues) => void> = { sign: startSign, flag: rateFlag, gate: endGate };

/** The signs of a dial, each showing only while its own turn of the wheel is the one in front. */
export function signs(s: Stuff, c: Hues, w: Wardrobe, held: Held): { node: THREE.Group; move: (pose: Pose) => void } {
	const node = new s.T.Group();
	const all = held.signs.map(({ at, sign }) => {
		const heap = s.build();
		DRAW[sign](placeIn(s, heap), c);
		const one = w.dress(heap.done(sign), 'mark');
		const turn = at * held.dial.step;
		one.position.set(Math.sin(turn + SIGN.turn) * SIGN.r, POST_FOOT, Math.cos(turn + SIGN.turn) * SIGN.r);
		one.rotation.y = turn;
		node.add(one);
		return { one, at };
	});
	return {
		node,
		move(pose) {
			for (const { one, at } of all) one.visible = Math.abs(at - pose.pos) <= NEAR_BY;
		}
	};
}

/* ---------- the payments ---------- */

const KINDS = ['off', 'interest', 'whole', 'over'] as const;
type Kind = (typeof KINDS)[number];
/** What was paid on top lies over the payment, always as thick: it says that, and not how much. */
const OVER = 0.07;

interface Pillar {
	node: THREE.Group;
	field: number;
	made: Record<Kind, THREE.Object3D>;
	ahead: Record<Kind, THREE.Object3D>;
}

function pillar(s: Stuff, c: Hues, w: Wardrobe, field: number): Pillar {
	const node = new s.T.Group();
	const turn = field * MONTH;
	node.position.set(Math.sin(turn) * RING, 0, Math.cos(turn) * RING);
	node.rotation.y = turn;
	node.userData.slot = field;
	const gold = c.gold.clone();
	const { green } = c;
	const block = (foot: THREE.Color, top: THREE.Color, clear: boolean, wide = 0.5): THREE.Object3D => {
		const one = w.dress(
			s
				.build()
				.box(wide, 1, wide * 0.72, { col: foot, top, clear })
				.done('post'),
			'pay'
		);
		node.add(one);
		return one;
	};
	const made: Pillar['made'] = {
		off: block(green.tone, green.lit, false),
		interest: block(gold.clone().lerp(c.sand, 0.1), s.paint('gold', 'lit'), false),
		whole: block(c.lit, c.pale, false),
		over: block(green.deep, green.tone, false, 0.58)
	};
	const ahead: Pillar['ahead'] = {
		off: block(green.pale, green.wash, true),
		interest: block(s.paint('gold', 'pale'), s.paint('gold', 'wash'), true),
		whole: block(c.pale, c.wash, true),
		over: block(green.pale, green.wash, true, 0.58)
	};
	node.add(
		w.dress(
			s
				.build()
				.box(0.66, POST_FOOT, 0.52, { at: [0, POST_FOOT, 0], col: c.stone })
				.done('foot'),
			'pay'
		)
	);
	return { node, field, made, ahead };
}

export function wheel(
	s: Stuff,
	c: Hues,
	w: Wardrobe,
	held: Held
): { node: THREE.Group; ring: THREE.Group; move: (pose: Pose) => void } {
	const { T } = s;
	const node = new T.Group();
	const path = s.build();
	for (let i = 0; i < FIELDS; i++)
		for (const row of [0, 1]) {
			const [from, to] = [(i - 0.5) * MONTH + 0.03, (i + 0.5) * MONTH - 0.03];
			const split = (from + to) / 2 + (row ? 0.06 : -0.05);
			const pair = [
				[from, split - 0.012],
				[split + 0.012, to]
			] as const;
			pair.forEach((ends, half) => {
				const n = i + row + half;
				path.add(wedge(s, row ? [4.26, 4.68] : [HUB + 0.1, 4.23], ends, 0.05 + (n % 3) * 0.008), {
					col: c.wash.clone().lerp(n % 2 ? c.sand : c.pale, 0.34)
				});
			});
		}
	node.add(w.dress(path.done('path'), 'path'));
	const pillars = Array.from({ length: FIELDS }, (_, field) => pillar(s, c, w, field));
	node.add(...pillars.map((p) => p.node));

	const ringed = s.build();
	ringed.add(new T.TorusGeometry(0.5, 0.036, 5, 28).rotateX(Math.PI / 2), {
		at: [0, 0.07, RING],
		col: c.gold,
		glow: true
	});
	const ring = w.dress(ringed.done('ring'), 'ring');

	function raise(p: Pillar, pose: Pose): void {
		const place = monthAt(p.field, pose.pos);
		const post = held.post(place);
		p.node.visible = post !== null;
		if (!post) return;
		const heights = { ...heightsOf(post, pose.hidden), over: 0 };
		const near = mix(1, 1.2, soft(1 - Math.abs(place - pose.pos)));
		p.node.scale.set(near, 1, near);
		let foot = POST_FOOT * 2;
		for (const kind of KINDS) {
			const tall = kind === 'over' ? (post.over ? OVER : 0) : heights[kind] * POST;
			p.made[kind].visible = tall > 0 && !post.ahead;
			p.ahead[kind].visible = tall > 0 && post.ahead;
			for (const one of [p.made[kind], p.ahead[kind]]) {
				one.position.y = foot;
				one.scale.y = Math.max(0.001, tall);
			}
			foot += tall;
		}
	}
	return {
		node,
		ring,
		move(pose) {
			for (const p of pillars) raise(p, pose);
			ring.visible = held.post(Math.round(pose.pos)) !== null;
			ring.position.y = liftOf(pose.free);
		}
	};
}
